import { useEffect } from "react";
import { isPrivatePath } from "@/lib/privatePaths";

interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string;
  ogImage?: string;
  ogType?: "website" | "article" | "product";
  canonicalUrl?: string;
  noIndex?: boolean;
}

const SITE_URL = "https://finatix.io";
const DEFAULT_TITLE = "Finatix | CIMA Training & Exam Prep";
const DEFAULT_DESCRIPTION =
  "Independent CIMA study for every level, from Certificate to Strategic case study. Free Certificate courses, syllabus-mapped lessons and marked practice.";
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png?v=3`;

const toAbsolute = (url: string) => {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
};

const setRobots = (content: string) => {
  let meta = document.querySelector('meta[name="robots"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "robots");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", content);
};

/** Keeps a page out of search results without touching its title. */
export const NoIndex = () => {
  useEffect(() => {
    setRobots("noindex, nofollow");
    return () => setRobots("index, follow");
  }, []);
  return null;
};

const SEOHead = ({
  title,
  description = DEFAULT_DESCRIPTION,
  keywords,
  ogImage = DEFAULT_OG_IMAGE,
  ogType = "website",
  canonicalUrl,
  noIndex: noIndexProp = false,
}: SEOHeadProps) => {
  const fullTitle = title ? `${title} | Finatix` : DEFAULT_TITLE;
  const absoluteOgImage = toAbsolute(ogImage);
  // Self-referencing canonical: use provided value or current pathname
  const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
  // Account, study and payment pages are never indexable, whatever the page asks for
  const noIndex = noIndexProp || isPrivatePath(pathname);
  const resolvedCanonical = canonicalUrl
    ? toAbsolute(canonicalUrl)
    : `${SITE_URL}${pathname}`;

  useEffect(() => {
    document.title = fullTitle;

    const updateMeta = (name: string, content: string, isProperty = false) => {
      const attr = isProperty ? "property" : "name";
      let meta = document.querySelector(`meta[${attr}="${name}"]`);
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute(attr, name);
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", content);
    };

    const updateLink = (rel: string, href: string) => {
      let link = document.querySelector(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement("link");
        link.setAttribute("rel", rel);
        document.head.appendChild(link);
      }
      link.setAttribute("href", href);
    };

    updateMeta("description", description);
    if (keywords) updateMeta("keywords", keywords);

    // Open Graph
    updateMeta("og:title", fullTitle, true);
    updateMeta("og:description", description, true);
    updateMeta("og:type", ogType, true);
    updateMeta("og:image", absoluteOgImage, true);
    updateMeta("og:image:width", "1200", true);
    updateMeta("og:image:height", "630", true);
    updateMeta("og:image:alt", fullTitle, true);
    updateMeta("og:url", resolvedCanonical, true);
    updateMeta("og:site_name", "Finatix", true);

    // Twitter
    updateMeta("twitter:card", "summary_large_image");
    updateMeta("twitter:title", fullTitle);
    updateMeta("twitter:description", description);
    updateMeta("twitter:image", absoluteOgImage);
    updateMeta("twitter:image:alt", fullTitle);
    updateMeta("twitter:site", "@Finatix");

    // Canonical (self-referencing by default)
    updateLink("canonical", resolvedCanonical);

    setRobots(noIndex ? "noindex, nofollow" : "index, follow");

    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [fullTitle, description, keywords, absoluteOgImage, ogType, resolvedCanonical, noIndex]);

  return null;
};

export default SEOHead;
