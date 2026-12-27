/**
 * Preload critical images
 */
export function preloadImage(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Get optimized image URL with size hints
 * For use with image CDNs that support resizing
 */
export function getOptimizedImageUrl(
  src: string,
  options: { width?: number; height?: number; quality?: number } = {}
): string {
  // If it's already an external URL with optimization params, return as-is
  if (src.includes("?") && (src.includes("w=") || src.includes("width="))) {
    return src;
  }

  // For Supabase storage URLs, add transform params
  if (src.includes("supabase") && src.includes("/storage/")) {
    const url = new URL(src);
    if (options.width) url.searchParams.set("width", options.width.toString());
    if (options.height) url.searchParams.set("height", options.height.toString());
    if (options.quality) url.searchParams.set("quality", options.quality.toString());
    return url.toString();
  }

  return src;
}
