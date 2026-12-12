import { ApiError, corsOptions, handleApiError } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST() {
  try {
    throw new ApiError("Email verification is handled by Clerk.", 410);
  } catch (err) {
    return handleApiError(err);
  }
}