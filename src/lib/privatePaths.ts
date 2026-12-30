// Pages that belong to a signed-in user or to a purchase in progress. They
// must never be indexed. Mirrors the Disallow list in public/robots.txt.
const PRIVATE_PREFIXES = [
  "/auth",
  "/admin",
  "/brand",
  "/dashboard",
  "/account",
  "/achievements",
  "/certificates",
  "/certificate-preview",
  "/complete-profile",
  "/unsubscribe",
  "/checkout",
  "/discussions",
  "/flashcards",
  "/notifications",
  "/referrals",
  "/practice",
  "/quiz",
  "/exam",
  "/mock-exam",
];

export function isPrivatePath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (/^\/courses\/[^/]+\/lesson(\/|$)/.test(path)) return true;
  return PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
