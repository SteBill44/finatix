import { useLayoutEffect, useState } from "react";

/**
 * The bars that sit at the bottom of the screen. Each one reports its own
 * height, so the others can stack above it and pages can leave room for all of
 * them: nothing is ever hidden behind a bar, and bars never cover each other.
 *
 * - nav: the phone and tablet bottom navigation
 * - action: a page's own bar (purchase bar, quiz and practice actions)
 * - cookie: the cookie banner
 */
export type BottomBar = "nav" | "action" | "cookie";

export const bottomBarVar = (bar: BottomBar) => `--bottom-${bar}-h`;

/** Returns a ref callback; attach it to the bar's outermost element. */
// The element that currently owns each bar's height. When one page's bar is
// removed after the next page's has mounted, it must not clear the new height.
const owners = new Map<BottomBar, HTMLElement>();

export function useBottomBar(bar: BottomBar) {
  const [element, setElement] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const name = bottomBarVar(bar);
    if (!element) return;

    // A bar hidden at this screen size has no height, so it reserves nothing.
    owners.set(bar, element);
    const measure = () => {
      if (owners.get(bar) === element) root.style.setProperty(name, `${element.offsetHeight}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      if (owners.get(bar) === element) {
        owners.delete(bar);
        root.style.removeProperty(name);
      }
    };
  }, [element, bar]);

  return setElement;
}
