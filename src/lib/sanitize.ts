import DOMPurify from "dompurify";

const SAFE_URI = /^(?:(?:https?|mailto):|\/|#)/i;

/**
 * Sanitize HTML content to prevent XSS attacks
 * Uses DOMPurify to clean potentially dangerous HTML
 */
export function sanitizeHtml(dirty: string): string {
  const clean = DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      "h1", "h2", "h3", "h4", "h5", "h6",
      "p", "br", "hr",
      "ul", "ol", "li",
      "strong", "b", "em", "i", "u", "s", "strike",
      "a", "img",
      "blockquote", "pre", "code",
      "table", "thead", "tbody", "tr", "th", "td",
      "div", "span",
      "sup", "sub",
    ],
    ALLOWED_ATTR: [
      "href", "target", "rel",
      "src", "alt", "title", "width", "height",
      "class", "id",
      "colspan", "rowspan",
    ],
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ["target"],
    FORBID_TAGS: ["script", "style", "object", "embed", "form", "input", "iframe"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "style"],
  });

  if (typeof DOMParser === "undefined") return clean;

  const parsed = new DOMParser().parseFromString(clean, "text/html");
  parsed.querySelectorAll("a[href], img[src]").forEach((node) => {
    const attr = node.hasAttribute("href") ? "href" : "src";
    const value = node.getAttribute(attr) ?? "";
    if (!SAFE_URI.test(value.trim())) node.removeAttribute(attr);
    if (node.tagName === "A") {
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
  return parsed.body.innerHTML;
}

/**
 * Sanitize and return HTML for use with dangerouslySetInnerHTML
 */
export function createSanitizedMarkup(html: string): { __html: string } {
  return { __html: sanitizeHtml(html) };
}
