import { Router } from "express";

import { evalTokenController } from "../controllers/auth.controller.js";
import { validateRequest } from "../middleware/validate.js";
import { evalTokenSchema } from "../validators/auth.validator.js";

export const evalRouter = Router();

evalRouter.post(
  "/token",
  validateRequest(evalTokenSchema, "body"),
  evalTokenController
);