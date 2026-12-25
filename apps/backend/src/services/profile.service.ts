
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/app-error.js";
import type { UpdateProfileInput } from "../validators/profile.validator.js";

// Get the logged-in user's profile
export async function getProfile(userId: string) {
  const profile = await prisma.userProfile.findUnique({
    where: {
      user_id: userId,
    },
  });

  if (!profile) {
    throw new AppError(
      404,
      "PROFILE_NOT_FOUND",
      "User profile not found"
    );
  }

  return profile;
}

// Update the logged-in user's profile
export async function updateProfile(
  userId: string,
  input: UpdateProfileInput
) {
  const existingProfile = await prisma.userProfile.findUnique({
    where: {
      user_id: userId,
    },
  });

  if (!existingProfile) {
    throw new AppError(
      404,
      "PROFILE_NOT_FOUND",
      "User profile not found"
    );
  }

  const updatedProfile = await prisma.userProfile.update({
    where: {
      user_id: userId,
    },
    data: input,
  });

  return updatedProfile;
}
