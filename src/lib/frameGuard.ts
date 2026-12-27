// Hosting sends no X-Frame-Options or frame-ancestors header, and neither can
// be set from a <meta> tag. Until hosting can send one, the live site refuses
// to run inside another site's frame. Preview hosts are left alone because
// the Lovable editor shows them in a frame.
const PROTECTED_HOSTS = ["finatix.io", "www.finatix.io"];

export function shouldRefuseFrame(hostname: string, framedByOtherOrigin: boolean): boolean {
  return framedByOtherOrigin && PROTECTED_HOSTS.includes(hostname);
}

function framedByOtherOrigin(): boolean {
  if (window.top === window.self) return false;
  try {
    // Reading a cross-origin parent's location throws.
    return window.top!.location.origin !== window.location.origin;
  } catch {
    return true;
  }
}

/** Returns true when the app must not start because it is framed elsewhere. */
export function refuseForeignFrame(root: HTMLElement): boolean {
  if (typeof window === "undefined") return false;
  if (!shouldRefuseFrame(window.location.hostname, framedByOtherOrigin())) return false;

  root.textContent = "";
  const link = document.createElement("a");
  link.href = window.location.href;
  link.target = "_top";
  link.rel = "noopener";
  link.textContent = "Open Finatix in its own window";
  link.style.cssText = "display:block;padding:2rem;font:16px system-ui,sans-serif;color:inherit";
  root.appendChild(link);
  return true;
}
