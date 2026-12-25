export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function notFoundError(message: string): AppError {
  return new AppError(404, "NOT_FOUND", message);
}

export function badRequestError(message: string, details?: unknown): AppError {
  return new AppError(400, "BAD_REQUEST", message, details);
}
