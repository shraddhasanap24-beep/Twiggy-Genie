import { prisma } from "../lib/prisma.js";

export interface HealthResult {
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  timestamp: string;
  uptime_seconds: number;
}

export async function checkHealth(): Promise<HealthResult> {
  const timestamp = new Date().toISOString();
  const uptime_seconds = Math.floor(process.uptime());

  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: "ok",
      database: "connected",
      timestamp,
      uptime_seconds,
    };
  } catch {
    return {
      status: "degraded",
      database: "disconnected",
      timestamp,
      uptime_seconds,
    };
  }
}
