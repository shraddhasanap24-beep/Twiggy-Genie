import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";

// Reuse a single PrismaClient instance across the backend process.
export const prisma = new PrismaClient({
  log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
