/** Turns a Clerk error (or anything thrown) into a user-facing message. */
export function clerkMessage(err: unknown): string {
  const e = err as { longMessage?: string; message?: string; errors?: { longMessage?: string; message?: string }[] } | null;
  return e?.errors?.[0]?.longMessage || e?.longMessage || e?.errors?.[0]?.message || e?.message || 'Something went wrong. Please try again.';
}
