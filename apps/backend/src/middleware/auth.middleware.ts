import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";

declare global {
  namespace Express {
    interface Request {
      user?: { 
        id: string;
      };
    }
  }
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return next(
      new AppError(401, "UNAUTHORIZED", "Authentication token required")
    );
  }

  const token = authorization.slice("Bearer ".length).trim();

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (typeof decoded === "string" || !decoded.sub) {
      return next(
        new AppError(401, "INVALID_TOKEN", "Invalid authentication token")
      );
    }

    req.user = { id: decoded.sub };
    next();
  } catch {
    next(
      new AppError(401, "INVALID_TOKEN", "Invalid or expired authentication token")
    );
  }
};