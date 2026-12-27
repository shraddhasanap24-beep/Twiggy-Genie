
import type { Request, Response } from "express";
import { asyncHandler } from "../middleware/async-handler.js";

import {
  previewOrder,
  placeOrder,
  trackOrder,
  cancelOrder,
  simulateOrderStatus,
  getOrderHistory,
  previewCancelOrder,
} from "../services/order.service.js";

// 1. Preview order
export const previewOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await previewOrder(req.user!.id, req.body);

    res.status(201).json({
      success: true,
      message: "Order preview created successfully",
      data: result,
    });
  }
);

// 2. Place order
export const placeOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await placeOrder(req.user!.id, req.body);

    res.status(result.requires_second_confirmation ? 202 : 200).json({
      success: true,
      message: result.requires_second_confirmation
        ? "Additional confirmation required"
        : "Order placed successfully",
      data: result,
    });
  }
);

// 3. Track order
export const trackOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await trackOrder(req.user!.id, req.params.id);

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

// 4. Cancel order
// 4. Preview order cancellation
export const previewCancelOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await previewCancelOrder(
      req.user!.id,
      req.params.id
    );

    res.status(201).json({
      success: true,
      message: "Cancellation preview created successfully",
      data: result,
    });
  }
);

// 5. Confirm order cancellation
export const cancelOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await cancelOrder(
      req.user!.id,
      req.params.id,
      req.body.confirmation_id
    );

    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  }
);
// 5. Simulate order status
export const simulateOrderStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await simulateOrderStatus(
      req.user!.id,
      req.params.id
    );

    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  }
);


export const getOrderHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getOrderHistory(req.user!.id);

    res.status(200).json({
      success: true,
      message: "Order history fetched successfully",
      data: result,
    });
  }
);
