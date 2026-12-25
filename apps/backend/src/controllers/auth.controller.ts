import type { Request, Response } from "express";

import { asyncHandler } from "../middleware/async-handler.js";
import {
  signup,
  login,
  getCurrentUser,
  createEvaluationToken,
  forgotPassword,
  resetPassword,
} from "../services/auth.service.js";
export const signupController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await signup(req.body);
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: result,
    });
  }
);

export const loginController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await login(req.body);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  }
);

export const meController = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await getCurrentUser(req.user!.id);

    res.status(200).json({
      success: true,
      data: { user },
    });
  }
);

export const evalTokenController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await createEvaluationToken(req.body);

    res.status(201).json({
      success: true,
      ...result,
    });
  }
);
export const forgotPasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await forgotPassword(req.body);

    res.status(200).json({
      success: true,
      ...result,
    });
  }
);

export const resetPasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await resetPassword(req.body);

    res.status(200).json({
      success: true,
      ...result,
    });
  }
);