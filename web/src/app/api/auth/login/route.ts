import { ApiError, corsOptions, handleApiError, jsonOk } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST() {
  try {
    throw new ApiError("Sign in is handled by Clerk at /sign-in", 410);
  } catch (err) {
    return handleApiError(err);
  }
}