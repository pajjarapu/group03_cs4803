export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function badRequest(message) {
  return new HttpError(400, message);
}

export function text(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) {
    throw badRequest('Some information is missing or invalid.');
  }
  return value.trim();
}

export function id(value) {
  const result = text(value, 140);
  if (!/^[A-Za-z0-9_-]+$/.test(result)) throw badRequest('Invalid item ID.');
  return result;
}

export function list(value, limit, map) {
  if (!Array.isArray(value) || value.length > limit) throw badRequest('Too many or invalid items.');
  return value.map(map);
}
