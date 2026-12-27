
import { z } from "zod";

// Validate when adding a dish to the cart.
export const addCartItemSchema = z.object({
  dish_id: z.string().trim().min(1, "Dish ID is required").max(32),
  quantity: z.number().int().min(1).max(20).default(1),
});

// Validate when updating the quantity of a cart item.
export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(20),
});

// Validate cart item ID in the URL.
export const cartItemIdParamSchema = z.object({
  id: z.string().trim().min(1).max(32),
});
// Validate confirmation before clearing the cart.
export const clearCartSchema = z.object({
  confirmation_id: z.string().trim().min(1, "Confirmation ID is required").max(64),
});

// TypeScript types inferred from Zod schemas.
export type AddCartItemInput = z.infer<typeof addCartItemSchema>;

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

export type CartItemIdParam = z.infer<typeof cartItemIdParamSchema>;
export type ClearCartInput = z.infer<typeof clearCartSchema>;
