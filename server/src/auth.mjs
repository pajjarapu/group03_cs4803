import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError, invalid, objectBody, unauthorized } from './http.mjs';
import { transaction } from './db.mjs';

const derive = promisify(scrypt);
const cookieName = 'stoveside_session';
const sessionDays = 30;
const windowMs = 15 * 60 * 1000;
const passwordOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const dummyHash = Buffer.alloc(48);

function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

function credentials(body, signup) {
  const input = objectBody(body);
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(email)) throw invalid('Enter a valid email address.');
  const password = input.password;
  if (typeof password !== 'string' || password.length < (signup ? 8 : 1) || Buffer.byteLength(password) > 256) {
    throw invalid(signup ? 'Use at least 8 characters and at most 256 UTF-8 bytes for your password.' : 'Enter your password.');
  }
  if (!signup) return { email, password };
  if (typeof input.timeZone !== 'string' || input.timeZone.length > 64 || /^[+\-]/.test(input.timeZone)) {
    throw invalid('Enter a valid IANA time zone.');
  }
  try {
    const timeZone = new Intl.DateTimeFormat('en', { timeZone: input.timeZone }).resolvedOptions().timeZone;
    return { email, password, timeZone };
  } catch {
    throw invalid('Enter a valid IANA time zone.');
  }
}

function sessionToken(request) {
  const authorization = request.get('authorization');
  const token = authorization
    ? /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization)?.[1]
    : request.get('cookie')?.match(/(?:^|;\s*)stoveside_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
  if (!token) throw unauthorized();
  return digest(token);
}

function publicAccount(row) {
  return { user: { id: row.id, email: row.email, timeZone: row.time_zone }, onboardingComplete: row.onboarding_complete };
}

export function registerAuth(router, pool, { secureCookies, allowedOrigins }) {
  const cookie = { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/api/v1' };
  const attempts = new Map();
  let active = 0;
  let resetAt = 0;

  function limitCredentials(request, _response, next) {
    if (Date.now() >= resetAt) {
      attempts.clear();
      resetAt = Date.now() + windowMs;
    }
    const bucket = request.ip;
    const count = attempts.get(bucket) ?? 0;
    if (count >= 25 || (!attempts.has(bucket) && attempts.size >= 10000) || active >= 4) {
      throw new HttpError(429, 'too_many_attempts', 'Too many attempts. Try again later.');
    }
    attempts.set(bucket, count + 1);
    next();
  }

  async function passwordKey(password, salt) {
    if (active >= 4) throw new HttpError(429, 'too_many_attempts', 'Too many attempts. Try again later.');
    active += 1;
    try {
      return await derive(password, salt, 32, passwordOptions);
    } finally {
      active -= 1;
    }
  }

  function checkCookieOrigin(request) {
    const origin = request.get('origin');
    if (!origin || !allowedOrigins.has(origin)) {
      throw new HttpError(403, 'invalid_origin', 'This browser origin cannot change kitchen data.');
    }
  }

  function isNative(request) {
    return !request.get('origin') && request.get('x-stoveside-client') === 'native';
  }

  function checkLoginOrigin(request, _response, next) {
    if (!isNative(request)) checkCookieOrigin(request);
    next();
  }

  async function makeSession(db, account) {
    const token = randomBytes(32).toString('base64url');
    await db.query('DELETE FROM sessions WHERE user_id = $1 AND expires_at <= now()', [account.id]);
    await db.query(`
      INSERT INTO sessions (token_hash, user_id, expires_at)
      VALUES ($1, $2, now() + ($3::int * interval '1 day'))
    `, [digest(token), account.id, sessionDays]);
    return { ...publicAccount(account), token };
  }

  function sendSession(request, response, result, status) {
    const { token, ...account } = result;
    if (isNative(request)) return response.status(status).json(result);
    response.cookie(cookieName, token, { ...cookie, maxAge: sessionDays * 24 * 60 * 60 * 1000 });
    return response.status(status).json(account);
  }

  router.post('/auth/signup', checkLoginOrigin, limitCredentials, async (request, response) => {
    const { email, password, timeZone } = credentials(request.body, true);
    const salt = randomBytes(16);
    const hash = Buffer.concat([salt, await passwordKey(password, salt)]).toString('hex');
    const result = await transaction(pool, async (db) => {
      const { rows: [account] } = await db.query(`
        INSERT INTO users (id, email, password_hash, time_zone) VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO NOTHING RETURNING id, email, time_zone, onboarding_complete
      `, [randomUUID(), email, hash, timeZone]);
      if (!account) throw new HttpError(409, 'email_in_use', 'An account already uses this email. Try signing in.');
      await db.query('INSERT INTO preferences (user_id) VALUES ($1)', [account.id]);
      return makeSession(db, account);
    });
    sendSession(request, response, result, 201);
  });

  router.post('/auth/login', checkLoginOrigin, limitCredentials, async (request, response) => {
    const { email, password } = credentials(request.body, false);
    const { rows: [account] } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const stored = account ? Buffer.from(account.password_hash, 'hex') : dummyHash;
    const key = await passwordKey(password, stored.subarray(0, 16));
    if (!timingSafeEqual(key, stored.subarray(16)) || !account) throw unauthorized('Email or password is incorrect.');
    const result = await transaction(pool, (db) => makeSession(db, account));
    sendSession(request, response, result, 200);
  });

  async function requireAccount(request, _response, next) {
    const tokenHash = sessionToken(request);
    if (!request.get('authorization') && !['GET', 'HEAD'].includes(request.method)) checkCookieOrigin(request);
    const { rows: [account] } = await pool.query(`
      SELECT u.id, u.email, u.time_zone, u.onboarding_complete
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()
    `, [tokenHash]);
    if (!account) throw unauthorized();
    request.account = account;
    request.tokenHash = tokenHash;
    next();
  }

  router.post('/auth/logout', requireAccount, async (request, response) => {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [request.tokenHash]);
    response.clearCookie(cookieName, cookie).sendStatus(204);
  });

  return requireAccount;
}
