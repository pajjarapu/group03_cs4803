import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { createInitialState } from '../../src/store/kitchen-state.ts';
import { transaction } from './db.mjs';
import { badRequest, HttpError, text } from './http.mjs';

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const duration = 30 * 24 * 60 * 60 * 1000;
const cookieName = 'stoveside_session';
const dummy = `${Buffer.alloc(16).toString('hex')}:${Buffer.alloc(32).toString('hex')}`;
const hash = (token) => createHash('sha256').update(token).digest('hex');
const publicUser = ({ id, email }) => ({ id, email });

async function digest(password) {
  const salt = randomBytes(16);
  const value = await derive(password, salt, 32, options);
  return `${salt.toString('hex')}:${value.toString('hex')}`;
}

async function matches(password, stored) {
  const [salt, expected] = stored.split(':').map((value) => Buffer.from(value, 'hex'));
  const value = await derive(password, salt, expected.length, options);
  return timingSafeEqual(value, expected);
}

function credentials(body, signup) {
  const email = text(body?.email, 254).toLowerCase();
  const password = body?.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid email address.');
  if (typeof password !== 'string' || password.length > 128 || password.length < (signup ? 8 : 1)) {
    throw badRequest(signup ? 'Use a password with 8 to 128 characters.' : 'Enter your password.');
  }
  return { email, password };
}

function getTimeZone(value) {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: text(value, 100) }).resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

export function isNativeRequest(request) {
  return !request.get('origin') && request.get('x-stoveside-client') === 'native';
}

export function createAuth(pool, secure) {
  const cookie = { httpOnly: true, secure, sameSite: 'lax', path: '/api/v1' };
  const windows = new Map();

  function limit(key, max) {
    const now = Date.now();
    if (windows.size >= 1024) {
      for (const [entry, window] of windows) if (window.until <= now) windows.delete(entry);
      if (windows.size >= 1024 && !windows.has(key)) throw new HttpError(429, 'Try again in a few minutes.');
    }
    const existing = windows.get(key);
    const window = existing?.until > now ? existing : { count: 0, until: now + 15 * 60_000 };
    if (++window.count > max) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
    windows.set(key, window);
  }

  function token(request) {
    const value = isNativeRequest(request)
      ? request.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
      : request.get('cookie')?.split(';').map((part) => part.trim()).find((part) =>
        part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    return /^[\w-]{43}$/.test(value ?? '') ? value : null;
  }

  async function issue(db, accountId) {
    const value = randomBytes(32).toString('base64url');
    await db.query('DELETE FROM app_sessions WHERE expires_at <= now()');
    await db.query('INSERT INTO app_sessions (token_digest, account_id, expires_at) VALUES ($1, $2, $3)',
      [hash(value), accountId, new Date(Date.now() + duration)]);
    return value;
  }

  function respond(request, response, account, value, status) {
    const native = isNativeRequest(request);
    if (!native) response.cookie(cookieName, value, { ...cookie, maxAge: duration });
    response.status(status).json({ user: publicUser(account), state: account.kitchen, ...(native ? { token: value } : {}) });
  }

  return {
    async signup(request, response) {
      const { email, password } = credentials(request.body, true);
      limit(`signup:ip:${request.ip}`, 40);
      limit(`signup:email:${email}`, 10);
      const passwordDigest = await digest(password);
      const state = createInitialState();
      const { account, value } = await transaction(pool, async (db) => {
        const { rows: [account] } = await db.query(`
          INSERT INTO app_accounts (id, email, password_digest, time_zone, kitchen)
          VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING RETURNING id, email, kitchen
        `, [randomUUID(), email, passwordDigest, getTimeZone(request.body.timeZone), JSON.stringify(state)]);
        if (!account) throw new HttpError(409, 'This email already has an account. Sign in instead.');
        const oldToken = token(request);
        if (oldToken) await db.query('DELETE FROM app_sessions WHERE token_digest = $1', [hash(oldToken)]);
        return { account, value: await issue(db, account.id) };
      });
      respond(request, response, account, value, 201);
    },
    async login(request, response) {
      const { email, password } = credentials(request.body, false);
      limit(`login:ip:${request.ip}`, 120);
      limit(`login:email:${email}`, 15);
      const { rows: [account] } = await pool.query(
        'SELECT id, email, kitchen, password_digest FROM app_accounts WHERE email = $1', [email],
      );
      if (!(await matches(password, account?.password_digest ?? dummy)) || !account) {
        throw new HttpError(401, 'Email or password is incorrect.');
      }
      const oldToken = token(request);
      const value = await transaction(pool, async (db) => {
        if (oldToken) await db.query('DELETE FROM app_sessions WHERE token_digest = $1', [hash(oldToken)]);
        return issue(db, account.id);
      });
      windows.delete(`login:email:${email}`);
      respond(request, response, account, value, 200);
    },
    async logout(request, response) {
      const value = token(request);
      if (value) await pool.query('DELETE FROM app_sessions WHERE token_digest = $1', [hash(value)]);
      if (!isNativeRequest(request)) response.clearCookie(cookieName, cookie);
      response.sendStatus(204);
    },
    async requireSession(request, _response, next) {
      const value = token(request);
      if (!value) throw new HttpError(401, 'Sign in to open your kitchen.');
      const { rows: [account] } = await pool.query(`
        SELECT a.id, a.email, a.kitchen
        FROM app_sessions s JOIN app_accounts a ON a.id = s.account_id
        WHERE s.token_digest = $1 AND s.expires_at > now()
      `, [hash(value)]);
      if (!account) throw new HttpError(401, 'Your session expired. Sign in again.');
      request.account = account;
      next();
    },
    bootstrap(request, response) {
      response.json({ user: publicUser(request.account), state: request.account.kitchen });
    },
  };
}
