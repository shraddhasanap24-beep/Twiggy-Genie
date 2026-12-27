import { z } from "zod";

// Request body for previewing the current cart.
export const previewOrderSchema = z.object({
  delivery_address: z.string().trim().min(5).max(300).optional(),
});

// Request body for placing an order.
export const placeOrderSchema = z.object({
  confirmation_id: z.string().trim().min(1).max(64),
  second_confirmation_id: z.string().trim().min(1).max(64).optional(),
});
// Request body for cancelling an order.
export const cancelOrderSchema = z.object({
  confirmation_id: z.string().trim().min(1).max(64),
});

// Request parameters for tracking or cancelling an order.
export const orderIdParamSchema = z.object({
  id: z.string().trim().min(1).max(64),
});

export type PreviewOrderInput = z.infer<
  typeof previewOrderSchema
>;

export type PlaceOrderInput = z.infer<
  typeof placeOrderSchema
>;

export type OrderIdParam = z.infer<
  typeof orderIdParamSchema
>;