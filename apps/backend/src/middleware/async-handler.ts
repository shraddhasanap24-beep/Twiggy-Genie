import type { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * Wraps an async Express 4 handler so rejected promises are passed to `next(err)`
 * and handled by the centralized error middleware.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
