import type { Request, Response } from "express";
import { checkHealth } from "../services/health.service.js";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const result = await checkHealth();
  const statusCode = result.status === "ok" ? 200 : 503;
  res.status(statusCode).json(result);
}
