
import type { Request, Response } from "express";

import {
  getRestaurantById,
  getRestaurantMenu,
  listRestaurants,
} from "../services/restaurant.service.js";

import type {
  GetMenuQuery,
  ListRestaurantsQuery,
  RestaurantIdParam,
} from "../validators/restaurant.validator.js";

export async function handleListRestaurants(
  req: Request,
  res: Response
): Promise<void> {
  const query = req.query as unknown as ListRestaurantsQuery;

  const result = await listRestaurants(query);

  res.status(200).json(result);
}

export async function handleGetRestaurantById(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = req.params as unknown as RestaurantIdParam;

  const restaurant = await getRestaurantById(id);

  res.status(200).json({ data: restaurant });
}

export async function handleGetRestaurantMenu(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = req.params as unknown as RestaurantIdParam;
  const query = req.query as unknown as GetMenuQuery;

  const menu = await getRestaurantMenu(id, query, req.user!.id);

  res.status(200).json({ data: menu });
}
