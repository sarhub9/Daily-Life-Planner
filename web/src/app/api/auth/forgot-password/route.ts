import { ApiError, corsOptions, handleApiError } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST() {
  try {
    throw new ApiError("Password reset is handled by Clerk on the sign-in page.", 410);
  } catch (err) {
    return handleApiError(err);
  }
}