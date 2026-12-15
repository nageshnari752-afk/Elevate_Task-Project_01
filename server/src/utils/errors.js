export class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, code = 'BAD_REQUEST', details) {
  return new AppError(400, code, message, details);
}

export function unauthorized(message = 'Authentication required.', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

export function forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

export function notFound(message = 'Resource not found.', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

export function conflict(message, code = 'CONFLICT') {
  return new AppError(409, code, message);
}

export function serviceUnavailable(message = 'Service temporarily unavailable.', code = 'SERVICE_UNAVAILABLE') {
  return new AppError(503, code, message);
}
