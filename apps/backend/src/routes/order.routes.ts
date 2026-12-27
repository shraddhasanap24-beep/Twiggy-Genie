
import { Router } from "express";

import {
  previewOrderController,
  placeOrderController,
  trackOrderController,
  cancelOrderController,
  previewCancelOrderController,
  simulateOrderStatusController,
  getOrderHistoryController,
} from "../controllers/order.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";

import {
  previewOrderSchema,
  placeOrderSchema,
  orderIdParamSchema,
  cancelOrderSchema,
} from "../validators/order.validator.js";

export const orderRouter = Router();

// All order routes require authentication.
orderRouter.use(authenticate);

// Preview the current cart before placing an order.
orderRouter.post(
  "/preview",
  validateRequest(previewOrderSchema, "body"),
  previewOrderController
);

// Place an order using its confirmation ID.
orderRouter.post(
  "/place",
  validateRequest(placeOrderSchema, "body"),
  placeOrderController
);
// Get logged-in user's order history.
orderRouter.get("/", getOrderHistoryController);
// Track an existing order.
orderRouter.get(
  "/:id",
  validateRequest(orderIdParamSchema, "params"),
  trackOrderController
);

// Cancel an existing order.
// Preview cancellation before asking for user approval.
orderRouter.post(
  "/:id/cancel-preview",
  validateRequest(orderIdParamSchema, "params"),
  previewCancelOrderController
);

// Cancel only with a valid confirmation ID.
orderRouter.post(
  "/:id/cancel",
  validateRequest(orderIdParamSchema, "params"),
  validateRequest(cancelOrderSchema, "body"),
  cancelOrderController
);
orderRouter.post(
  "/:id/simulate-status",
  validateRequest(orderIdParamSchema, "params"),
  simulateOrderStatusController
);