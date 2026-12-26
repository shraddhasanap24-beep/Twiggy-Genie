
import { resolveLocationCoordinates } from "@twiggy/safety";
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

  const dataToUpdate: UpdateProfileInput = { ...input };

  // Automatically resolve internal coordinates server-side when city/address changes
  // so users never need to enter latitude or longitude manually.
  if (
    (input.city !== undefined || input.address !== undefined) &&
    input.lat === undefined &&
    input.lng === undefined
  ) {
    const resolved = resolveLocationCoordinates(
      input.city ?? existingProfile.city,
      input.address ?? existingProfile.address
    );
    dataToUpdate.lat = resolved.lat;
    dataToUpdate.lng = resolved.lng;
  }

  const updatedProfile = await prisma.userProfile.update({
    where: {
      user_id: userId,
    },
    data: dataToUpdate,
  });

  return updatedProfile;
}
