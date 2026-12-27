
import type { Request, Response } from "express";

import { asyncHandler } from "../middleware/async-handler.js";

import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  previewClearCart,
  clearCart,
} from "../services/cart.service.js";

// GET /api/cart
export const getCartController = asyncHandler(
  async (req: Request, res: Response) => {
    const cart = await getCart(req.user!.id);

    res.status(200).json({
      success: true,
      data: { cart },
    });
  }
);

// POST /api/cart/items
export const addCartItemController = asyncHandler(
  async (req: Request, res: Response) => {
    const cart = await addCartItem(req.user!.id, req.body);

    res.status(201).json({
      success: true,
      message: "Item added to cart successfully",
      data: { cart },
    });
  }
);

// PATCH /api/cart/items/:id
export const updateCartItemController = asyncHandler(
  async (req: Request, res: Response) => {
    const cart = await updateCartItem(
      req.user!.id,
      req.params.id,
      req.body
    );

    res.status(200).json({
      success: true,
      message: "Cart item quantity updated successfully",
      data: { cart },
    });
  }
);

// POST /api/cart/clear-preview
export const previewClearCartController = asyncHandler(
  async (req: Request, res: Response) => {
    const preview = await previewClearCart(req.user!.id);

    res.status(200).json({
      success: true,
      message: "Cart clearing preview created",
      data: { preview },
    });
  }
);

// DELETE /api/cart/items/:id
export const removeCartItemController = asyncHandler(
  async (req: Request, res: Response) => {
    const cart = await removeCartItem(
      req.user!.id,
      req.params.id
    );

    res.status(200).json({
      success: true,
      message: "Cart item removed successfully",
      data: { cart },
    });
  }
);

// DELETE /api/cart
export const clearCartController = asyncHandler(
  async (req: Request, res: Response) => {
    const cart = await clearCart(
      req.user!.id,
      req.body.confirmation_id
    );

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      data: { cart },
    });
  }
);
