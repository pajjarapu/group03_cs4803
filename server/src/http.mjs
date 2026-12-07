export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function invalid(message) {
  return new HttpError(400, 'invalid_request', message);
}

export function missing(message) {
  return new HttpError(404, 'not_found', message);
}

export function unauthorized(message = 'Sign in to access your kitchen.') {
  return new HttpError(401, 'unauthorized', message);
}

export function objectBody(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid('Expected a JSON object.');
  return value;
}

export function id(value) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(value)) throw invalid('Invalid ID.');
  return value;
}

export function uuid(value) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) {
    throw invalid('Invalid UUID.');
  }
  return value.toLowerCase();
}
