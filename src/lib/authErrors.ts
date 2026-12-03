/** Maps raw Supabase auth error messages to plain, friendly text. Matching
 * is case-insensitive "contains"; anything unmatched is passed through. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("rate limit")) return "Too many emails were sent recently. Please wait a few minutes and try again.";
  if (m.includes("error sending")) return "We couldn't send the email right now. Please try again in a minute.";
  if (m.includes("invalid login credentials")) return "Wrong email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. Check your inbox (and spam) for the link.";
  if (m.includes("user already registered")) return "This email already has an account. Sign in instead.";
  if (m.includes("password should be at least")) return "Password must be at least 6 characters.";
  return message;
}
