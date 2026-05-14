export class AppError extends Error {
  constructor(message, statusCode, code, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "AUTH_UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Access denied") {
    super(message, 403, "AUTH_FORBIDDEN");
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request payload", details = undefined) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Stale write rejected", details = undefined) {
    super(message, 409, "VERSION_CONFLICT", details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}
