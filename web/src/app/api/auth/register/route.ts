import { ApiError, corsOptions, handleApiError } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST() {
  try {
    throw new ApiError("Registration is handled by Clerk at /sign-up", 410);
  } catch (err) {
    return handleApiError(err);
  }
}