/**
 * Custom application errors.
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number = 500, code: string = "INTERNAL_ERROR", isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, "VALIDATION_ERROR", true);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, "NOT_FOUND", true);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "Non autorisé") {
    super(message, 401, "UNAUTHORIZED", true);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Accès interdit") {
    super(message, 403, "FORBIDDEN", true);
  }
}

export class LLMError extends AppError {
  constructor(message: string) {
    super(message, 502, "LLM_ERROR", true);
  }
}

export class EngineError extends AppError {
  constructor(message: string) {
    super(message, 500, "ENGINE_ERROR", true);
  }
}