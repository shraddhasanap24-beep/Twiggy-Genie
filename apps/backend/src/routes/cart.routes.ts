
import { Router } from "express";

import {
  getCartController,
  addCartItemController,
  updateCartItemController,
  removeCartItemController,
  previewClearCartController,
  clearCartController,
} from "../controllers/cart.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";

import {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemIdParamSchema,
  clearCartSchema,
} from "../validators/cart.validator.js";

export const cartRouter = Router();

// All cart routes require authentication.
cartRouter.use(authenticate);

// GET /api/cart
// View the current user's cart.
cartRouter.get("/", getCartController);

// DELETE /api/cart
// POST /api/cart/clear-preview
// Preview the cart before requesting approval to clear it.
cartRouter.post("/clear-preview", previewClearCartController);

// DELETE /api/cart
// Clear the cart only with a valid confirmation.
cartRouter.delete(
  "/",
  validateRequest(clearCartSchema, "body"),
  clearCartController
);

// POST /api/cart/items
// Add a dish to the cart.
cartRouter.post(
  "/items",
  validateRequest(addCartItemSchema, "body"),
  addCartItemController
);

// PATCH /api/cart/items/:id
// Update the quantity of a cart item.
cartRouter.patch(
  "/items/:id",
  validateRequest(cartItemIdParamSchema, "params"),
  validateRequest(updateCartItemSchema, "body"),
  updateCartItemController
);
// POST /api/cart/clear-preview
// Preview the cart before requesting approval to clear it.
cartRouter.delete(
  "/items/:id",
  validateRequest(cartItemIdParamSchema, "params"),
  removeCartItemController
);
