import { Router } from "express";

import {
  getProfileController,
  updateProfileController,
} from "../controllers/profile.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";
import { updateProfileSchema } from "../validators/profile.validator.js";

export const profileRouter = Router();

profileRouter.use(authenticate);

profileRouter.get("/", getProfileController);

profileRouter.put(
  "/",
  validateRequest(updateProfileSchema, "body"),
  updateProfileController
);
