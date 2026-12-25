
import type { Request, Response } from "express";
import { asyncHandler } from "../middleware/async-handler.js";

import {
  getProfile,
  updateProfile,
} from "../services/profile.service.js";

export const getProfileController = asyncHandler(
  async (req: Request, res: Response) => {
    const profile = await getProfile(req.user!.id);

    res.status(200).json({
      success: true,
      data: { profile },
    });
  }
);

export const updateProfileController = asyncHandler(
  async (req: Request, res: Response) => {
    const profile = await updateProfile(
      req.user!.id,
      req.body
    );

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: { profile },
    });
  }
);
