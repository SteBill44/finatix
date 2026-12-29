import { supabase } from "@/integrations/supabase/client";

/**
 * Given a stored Supabase Storage URL (public or otherwise) for the
 * `lesson-videos` or `resources` bucket, return a short-lived signed URL.
 * If the URL doesn't match a known private bucket, it is returned unchanged.
 */
const PRIVATE_BUCKETS = ["lesson-videos", "resources"] as const;

export function parseStorageUrl(url: string): { bucket: string; path: string } | null {
  try {
    const match = url.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?.*)?$/);
    if (!match) return null;
    return { bucket: match[1], path: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

export async function resolveStorageUrl(url: string | null | undefined, expiresIn = 3600): Promise<string | null> {
  if (!url) return null;
  const parsed = parseStorageUrl(url);
  if (!parsed) return url;
  if (!PRIVATE_BUCKETS.includes(parsed.bucket as (typeof PRIVATE_BUCKETS)[number])) return url;

  const { data, error } = await supabase.storage
    .from(parsed.bucket)
    .createSignedUrl(parsed.path, expiresIn);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** The private bucket that holds lesson PDFs and chapter notes. */
export const RESOURCES_BUCKET = "resources";

/** True for an object path inside a bucket: not a URL and not rooted at "/". */
export function isStorageObjectPath(path: string | null | undefined): path is string {
  const value = path?.trim();
  return !!value && !value.startsWith("/") && !value.includes("://") && !value.includes("..");
}

/**
 * A short-lived signed URL for an object path in the private resources
 * bucket. Storage decides whether the signed-in student may read it.
 */
export async function signedResourceUrl(path: string | null | undefined, expiresIn = 3600): Promise<string | null> {
  if (!isStorageObjectPath(path)) return null;
  const { data, error } = await supabase.storage.from(RESOURCES_BUCKET).createSignedUrl(path.trim(), expiresIn);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/**
 * Opens a private resource in a new tab through a signed URL. The tab is
 * opened first, while the click is still being handled, so pop-up blockers
 * allow it. Returns false when the file could not be opened.
 */
export async function openResourceInNewTab(path: string | null | undefined): Promise<boolean> {
  if (!isStorageObjectPath(path)) return false;
  const tab = window.open("", "_blank");
  const url = await signedResourceUrl(path);
  if (!url || !tab) {
    tab?.close();
    return false;
  }
  tab.opener = null;
  tab.location.href = url;
  return true;
}
