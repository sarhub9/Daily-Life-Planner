/** Turns a Clerk error (or anything thrown) into a user-facing message. */
export function clerkMessage(err: unknown): string {
  const e = err as {
    code?: string;
    longMessage?: string;
    message?: string;
    errors?: { code?: string; longMessage?: string; message?: string }[];
  } | null;
  const code = e?.errors?.[0]?.code || e?.code;
  const text = e?.errors?.[0]?.longMessage || e?.longMessage || e?.errors?.[0]?.message || e?.message || '';
  if (code === 'strategy_for_user_invalid' || /verification strategy is not valid/i.test(text)) {
    return 'This account has no password (it was created with Google/Microsoft/Apple). Use that button below, or tap "Forgot password?" to set a password.';
  }
  return text || 'Something went wrong. Please try again.';
}
