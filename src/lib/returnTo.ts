/**
 * Where to send someone after they sign in: the protected page they first
 * tried to open, including its query string and hash.
 *
 * The destination is kept for the browser tab only, so it survives the trip
 * to Google or Apple and back, and it is only ever a path inside this site.
 */

const KEY = "finatix_return_to";
const MAX_AGE_MS = 30 * 60 * 1000;
const MAX_LENGTH = 2000;
/** Sign-in screens are never a place to "return" to. */
const NOT_A_DESTINATION = ["/auth", "/complete-profile"];
const PLACEHOLDER_ORIGIN = "https://finatix.invalid";

/**
 * Returns the value as `path?query#hash` when it is a safe destination inside
 * this site, otherwise null. Rejects other sites ("https://…", "//host"),
 * backslash tricks, control characters and the sign-in screens themselves.
 */
export function safeInternalPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_LENGTH) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN) return null;
  if (url.pathname.startsWith("//")) return null;
  if (NOT_A_DESTINATION.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return null;

  return `${url.pathname}${url.search}${url.hash}`;
}

/** Remembers the page to return to. Unsafe values are ignored. */
export function rememberReturnTo(value: unknown): string | null {
  const path = safeInternalPath(value);
  if (!path) return null;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, savedAt: Date.now() }));
  } catch {
    /* storage unavailable: sign-in simply lands on the default page */
  }
  return path;
}

/** Reads the remembered page without clearing it. Re-checked on every read. */
export function peekReturnTo(): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { path?: unknown; savedAt?: unknown };
    const fresh = typeof parsed?.savedAt === "number" && Date.now() - parsed.savedAt <= MAX_AGE_MS;
    const path = fresh ? safeInternalPath(parsed.path) : null;
    if (!path) sessionStorage.removeItem(KEY);
    return path;
  } catch {
    return null;
  }
}

export function clearReturnTo() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Forgets the remembered page once the signed-in user has arrived on it. */
export function clearReturnToIfReached(currentPath: string) {
  if (peekReturnTo() === currentPath) clearReturnTo();
}

/**
 * True while a password sign-in still owes an authenticator code. The session
 * exists, but the sign-in form has to finish before anyone is sent onwards.
 */
export function awaitingMfaCode(
  session: { access_token?: string; user?: { factors?: Array<{ factor_type?: string; status?: string }> | null } | null } | null | undefined,
): boolean {
  const hasVerifiedTotp = Boolean(
    session?.user?.factors?.some((f) => f.factor_type === "totp" && f.status === "verified"),
  );
  if (!hasVerifiedTotp) return false;
  try {
    const payload = session?.access_token?.split(".")[1] ?? "";
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return (JSON.parse(json) as { aal?: string }).aal !== "aal2";
  } catch {
    return true;
  }
}
