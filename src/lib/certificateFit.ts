/**
 * Shrink or wrap the student name and course title so they stay inside the
 * certificate canvas. Mirrors the Sidebar mockup: try a single line first,
 * then wrap, then break a single long word as a last resort.
 */
export function fitCertificateText(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>(".fx-cert-fitbox")) {
    const el = box.querySelector<HTMLElement>(".fx-cert-fit");
    if (!el) continue;

    const max = Number(el.dataset.max);
    const min = Number(el.dataset.min);
    const isCourse = box.classList.contains("fx-cert-course");
    el.classList.remove("fx-cert-break-long");

    const height = () => el.getBoundingClientRect().height;
    const fits = () =>
      height() <= Number(box.dataset.height) + 0.5 && el.scrollWidth <= box.clientWidth + 0.5;

    let done = false;
    const threshold = isCourse ? 0.78 : 0.72;
    el.style.whiteSpace = "nowrap";
    for (let s = max; s >= Math.ceil(max * threshold); s--) {
      el.style.fontSize = `${s}px`;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rangeWidth =
        typeof range.getBoundingClientRect === "function"
          ? range.getBoundingClientRect().width
          : el.scrollWidth;
      if (rangeWidth <= box.clientWidth && fits()) {
        done = true;
        break;
      }
    }

    if (!done) {
      el.style.whiteSpace = "normal";
      const start = Math.min(max - 1, Math.floor(max * (isCourse ? 1 : 0.85)));
      for (let s = start; s >= min; s--) {
        el.style.fontSize = `${s}px`;
        if (fits() && height() <= s * 1.12 * 2 + 11) {
          done = true;
          break;
        }
      }
      if (!done) {
        for (let s = start; s >= min; s--) {
          el.style.fontSize = `${s}px`;
          if (fits()) {
            done = true;
            break;
          }
        }
      }
    }

    if (!done) el.classList.add("fx-cert-break-long");
    el.dataset.fitted = done ? "yes" : "no";
  }
}

export function splitCertificateWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}
