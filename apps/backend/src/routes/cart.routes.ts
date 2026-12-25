
import { Router } from "express";

import {
  getCartController,
  addCartItemController,
  updateCartItemController,
  removeCartItemController,
  clearCartController,
} from "../controllers/cart.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";

import {
  addCartItemSchema,
  updateCartItemSchema,
  cartItemIdParamSchema,
} from "../validators/cart.validator.js";

export const cartRouter = Router();

// All cart routes require authentication.
cartRouter.use(authenticate);

// GET /api/cart
// View the current user's cart.
cartRouter.get("/", getCartController);

// DELETE /api/cart
cartRouter.delete("/", clearCartController);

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

// DELETE /api/cart/items/:id
// Remove a dish from the cart.
cartRouter.delete(
  "/items/:id",
  validateRequest(cartItemIdParamSchema, "params"),
  removeCartItemController
);
