
import { Router } from "express";

import {
  signupController,
  loginController,
  meController,
  forgotPasswordController,
  resetPasswordController,
} from "../controllers/auth.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";

import {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post(
  "/signup",
  validateRequest(signupSchema, "body"),
  signupController
);

authRouter.post(
  "/login",
  validateRequest(loginSchema, "body"),
  loginController
);

authRouter.get("/me", authenticate, meController);

authRouter.post(
  "/forgot-password",
  validateRequest(forgotPasswordSchema, "body"),
  forgotPasswordController
);

authRouter.post(
  "/reset-password",
  validateRequest(resetPasswordSchema, "body"),
  resetPasswordController
);
