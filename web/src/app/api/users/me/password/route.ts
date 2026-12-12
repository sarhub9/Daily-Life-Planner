import { ApiError, corsOptions, handleApiError } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function PATCH() {
  try {
    throw new ApiError("Change your password from the account menu (Clerk).", 410);
  } catch (err) {
    return handleApiError(err);
  }
}