
import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { AppError } from "../errors/app-error.js";

type RequestPart = "params" | "query" | "body";

export function validateRequest(
  schema: ZodTypeAny,
  part: RequestPart
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[part]);

    if (!result.success) {
      next(
        new AppError(
          400,
          "VALIDATION_ERROR",
          `Invalid request ${part}`,
          result.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          }))
        )
      );
      return;
    }

    req[part] = result.data;
    next();
  };
}
