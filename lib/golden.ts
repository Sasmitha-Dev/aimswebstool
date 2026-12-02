export const GOLDEN_ADMIN_EMAILS = new Set(["sasmithakalpa1@aims.com"]);

export function isGoldenEmail(email?: string | null): boolean {
  if (!email) return false;
  return GOLDEN_ADMIN_EMAILS.has(email.trim().toLowerCase());
}
