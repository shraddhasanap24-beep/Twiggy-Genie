import { Router } from "express";

import {
  handleGetRestaurantById,
  handleGetRestaurantMenu,
  handleListRestaurants,
} from "../controllers/restaurant.controller.js";

import { asyncHandler } from "../middleware/async-handler.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";

import {
  getMenuQuerySchema,
  listRestaurantsQuerySchema,
  restaurantIdParamSchema,
} from "../validators/restaurant.validator.js";

export const restaurantRouter = Router();

// Get all restaurants with search and filters
restaurantRouter.get(
  "/",
  validateRequest(listRestaurantsQuerySchema, "query"),
  asyncHandler(handleListRestaurants)
);

// Get restaurant details
restaurantRouter.get(
  "/:id",
  validateRequest(restaurantIdParamSchema, "params"),
  asyncHandler(handleGetRestaurantById)
);

// Get restaurant menu (requires user authentication)
restaurantRouter.get(
  "/:id/menu",
  authenticate,
  validateRequest(restaurantIdParamSchema, "params"),
  validateRequest(getMenuQuerySchema, "query"),
  asyncHandler(handleGetRestaurantMenu)
);
