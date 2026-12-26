import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { sendPasswordResetEmail } from "../lib/email.js";

import { resolveLocationCoordinates } from "@twiggy/safety";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import type {
  SignupInput,
  LoginInput,
  EvalTokenInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from "../validators/auth.validator.js";

function createToken(userId: string): string {
  return jwt.sign(
    { sub: userId },
    env.JWT_SECRET,
    {
      expiresIn: "7d",
      algorithm: "HS256",
    }
  );
}

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  profile: unknown;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profile: user.profile,
  };
}

export async function signup(input: SignupInput) {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existingUser) {
    throw new AppError(409, "EMAIL_EXISTS", "Email is already registered");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const coords = resolveLocationCoordinates(input.city, input.address);

  try {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        password_hash: passwordHash,
        profile: {
          create: {
            diet: input.diet,
            allergens: input.allergens,
            city: input.city,
            budget: input.budget,
            address: input.address,
            lat: coords.lat,
            lng: coords.lng,
          },
        },
      },
      include: { profile: true },
    });

    return {
      user: publicUser(user),
      token: createToken(user.id),
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(409, "EMAIL_EXISTS", "Email is already registered");
    }
    throw error;
  }
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { profile: true },
  });

  if (!user || !user.password_hash) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user.password_hash
  );

  if (!passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  return {
    user: publicUser(user),
    token: createToken(user.id),
  };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  return publicUser(user);
}

export async function createEvaluationToken(input: EvalTokenInput) {
  const email = `eval-${randomUUID()}@twiggy.local`;

  const diet = input.diet === "eggetarian" ? "egg" : input.diet;
  const coords = resolveLocationCoordinates(input.city);

  const user = await prisma.user.create({
    data: {
      name: "Twiggy Evaluator",
      email,
      profile: {
        create: {
          diet,
          allergens: input.allergens,
          city: input.city,
          budget: input.budget,
          address: `${input.city} Central, India`,
          lat: coords.lat,
          lng: coords.lng,
        },
      },
    },
  });

  return {
    token: createToken(user.id),
    user_id: user.id,
  };
}

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function forgotPassword(input: ForgotPasswordInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  // Return the same result for unknown accounts and demo accounts.
  if (!user || !user.password_hash) {
    return {
      message: "If an account exists, a password reset email will be sent.",
    };
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(rawToken);

  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.passwordResetToken.deleteMany({
    where: {
      user_id: user.id,
      used_at: null,
    },
  });

  await prisma.passwordResetToken.create({
    data: {
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
    },
  });

  const resetUrl =
    `${env.FRONTEND_URL}/reset-password?token=${rawToken}`;

  try {
    await sendPasswordResetEmail(user.email, resetUrl);
    } catch (error) {
    console.error(
      "[Password Reset Email Error]:",
      error instanceof Error ? error.message : "Unknown email error"
    );

    await prisma.passwordResetToken.deleteMany({
      where: { token_hash: tokenHash },
    });

    throw new AppError(
      500,
      "EMAIL_SEND_FAILED",
      "Unable to send password reset email. Please try again later."
    );
  }

  return {
    message: "If an account exists, a password reset email will be sent.",
  };
}

export async function resetPassword(input: ResetPasswordInput) {
  const tokenHash = hashResetToken(input.token);
  const now = new Date();

  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: { token_hash: tokenHash },
  });

  if (
    !resetRecord ||
    resetRecord.used_at ||
    resetRecord.expires_at <= now
  ) {
    throw new AppError(
      400,
      "INVALID_RESET_TOKEN",
      "Password reset link is invalid or expired."
    );
  }

  const newPasswordHash = await bcrypt.hash(input.password, 12);

  await prisma.$transaction(async (tx) => {
    const result = await tx.passwordResetToken.updateMany({
      where: {
        id: resetRecord.id,
        used_at: null,
        expires_at: { gt: now },
      },
      data: { used_at: now },
    });

    if (result.count !== 1) {
      throw new AppError(
        400,
        "INVALID_RESET_TOKEN",
        "Password reset link is invalid or expired."
      );
    }

    await tx.user.update({
      where: { id: resetRecord.user_id },
      data: { password_hash: newPasswordHash },
    });

    // Invalidate any other outstanding reset links.
    await tx.passwordResetToken.updateMany({
      where: {
        user_id: resetRecord.user_id,
        used_at: null,
      },
      data: { used_at: now },
    });
  });

  return { message: "Password reset successful. Please log in." };
}
