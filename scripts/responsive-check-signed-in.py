"""Responsive cut-off check for the signed-in pages (read-only: it never submits anything).

Needs a signed-in browser session for the dev server. In the Lovable sandbox:
    lovable auth-session --json --self && python3 scripts/responsive-check-signed-in.py
At phone and tablet sizes it scrolls each page to its end and fails when the
page scrolls sideways, text is clipped or ellipsised, any footer text or the end
of the page content sits behind a fixed bar, Back to top shows below the desktop
size, a floating button sits over a control, or the open menu is see-through,
runs behind a bar or cannot bring every item fully into view.
"""
import asyncio, json, sys
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

S = Path("/tmp/browser/responsive-signed-in/screenshots"); S.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)
BASE = "http://localhost:8080"
COURSE = "ba1-business-economics"
SIZES = [(320, 568), (375, 667), (390, 844), (844, 390), (768, 1024), (820, 1180), (1024, 768)]
PAGES = ["/account", "/dashboard", f"/courses/{COURSE}", f"/practice/{COURSE}", "/flashcards", "/certificates",
         "/discussions", "/notifications", "/referrals", "/achievements", "/complete-profile", "/admin"]
JS = """() => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const r = (el) => el.getBoundingClientRect();
  const shown = (el) => el && el.offsetHeight > 0;
  const nav = document.querySelector('nav[aria-label="Main"]');
  const cookie = document.querySelector('[aria-label="Cookie choices"]');
  const footer = document.querySelector('footer');
  const main = document.querySelector('main');
  const tops = [];
  if (shown(nav)) tops.push(r(nav).top);
  if (shown(cookie)) tops.push(r(cookie).top);
  const top = Math.min(vh, ...tops);
  const leaves = (root) => root ? [...root.querySelectorAll('*')].filter(e => e.offsetHeight > 0 && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) : [];
  const out = { hscroll: document.documentElement.scrollWidth - vw };
  out.footerHidden = leaves(footer).filter(e => r(e).bottom > top + 1).map(e => e.textContent.trim().slice(0, 40));
  out.contentHidden = main ? Math.max(0, Math.round(r(main).bottom - top)) : 0;
  out.clipped = leaves(main).filter(e => {
    if (e.closest('.sr-only')) return false;
    const cs = getComputedStyle(e), box = r(e);
    if (box.right > vw + 1 || box.left < -1) {
      // inside a region that is meant to scroll sideways
      for (let p = e.parentElement; p && p !== main; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return false; }
      return true;
    }
    return (cs.textOverflow === 'ellipsis' || cs.webkitLineClamp !== 'none') && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
  }).map(e => e.tagName + '.' + String(e.className).slice(0, 50) + ' | ' + e.textContent.trim().slice(0, 30)).slice(0, 6);
  const btt = document.querySelector('button[aria-label="Back to top"]');
  out.backToTopShown = !!btt && getComputedStyle(btt).display !== 'none' && vw < 1024;
  // floating buttons must not sit over a control
  out.floatingOverlap = [...document.querySelectorAll('button.fixed, a.fixed')].filter(shown).filter(f => getComputedStyle(f).opacity !== '0').flatMap(f => {
    const a = r(f);
    return [...document.querySelectorAll('main button, main a, main input, main [role=switch]')].filter(c => c !== f && shown(c) && !f.contains(c)).filter(c => { const b = r(c); return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1; }).map(c => (f.getAttribute('aria-label') || 'floating') + ' over ' + (c.textContent || c.getAttribute('aria-label') || c.tagName).trim().slice(0, 25));
  }).slice(0, 4);
  return out;
}"""
MENU_JS = """() => {
  const panel = document.getElementById('mobile-navigation');
  const p = panel.getBoundingClientRect();
  const tops = [...document.querySelectorAll('nav[aria-label="Main"], [aria-label="Cookie choices"]')].filter(e => e.offsetHeight > 0).map(e => e.getBoundingClientRect().top);
  const limit = Math.min(window.innerHeight, ...tops);
  const bg = getComputedStyle(panel).backgroundColor;
  const alpha = (bg.match(/rgba?\\(([^)]+)\\)/)[1].split(',')[3] ?? '1').trim();
  const cut = [];
  for (const item of panel.querySelectorAll('a, button')) {
    item.scrollIntoView({ block: 'nearest' });
    const b = item.getBoundingClientRect();
    if (b.top < p.top - 1 || b.bottom > p.bottom + 1 || b.bottom > limit + 1 || b.right > document.documentElement.clientWidth + 1 || item.scrollWidth > item.clientWidth + 1) cut.push(item.textContent.trim());
  }
  return { panelBottom: Math.round(p.bottom), limit: Math.round(limit), alpha, items: panel.querySelectorAll('a, button').length, cut, scrolls: panel.scrollHeight - panel.clientHeight };
}"""

async def settle_banner(page):
    # The cookie banner arrives a second after load and the page grows to make room for it.
    banner = page.get_by_role("region", name="Cookie choices")
    await expect(banner).to_be_visible()
    await banner.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
    await expect(banner).to_have_css("opacity", "1")

async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for (w, h) in SIZES:
            ctx = await signed_in_context(b, viewport={"width": w, "height": h}, has_touch=w < 1024)
            page = await ctx.new_page()
            page.on("pageerror", lambda e: print("PAGEERROR:", e))
            for path in PAGES:
                await page.goto(BASE + path, wait_until="domcontentloaded")
                await expect(page.locator("footer")).to_be_visible()
                await expect(page.locator("main h1").first).to_be_visible()
                if path == "/flashcards":
                    await page.get_by_role("tab", name="Course Decks").click()
                    await expect(page.get_by_role("tabpanel", name="Course Decks")).to_be_visible()
                await settle_banner(page)
                await page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                await page.wait_for_function("() => Math.abs(window.scrollY + window.innerHeight - document.documentElement.scrollHeight) < 2")
                res = await page.evaluate(JS)
                ok = res["hscroll"] <= 0 and not res["footerHidden"] and not res["contentHidden"] and not res["clipped"] and not res["backToTopShown"] and not res["floatingOverlap"]
                bad += 0 if ok else 1
                print(("ok  " if ok else "BAD ") + f"{w}x{h} {path} {'' if ok else json.dumps(res)}")
                if (w, h) in [(390, 844), (768, 1024)]:
                    await page.screenshot(path=str(S / f"{w}-{path.strip('/').replace('/', '_')}.png"))
            if w < 1024:
                await page.goto(BASE + "/dashboard", wait_until="domcontentloaded")
                await expect(page.locator("main h1").first).to_be_visible()
                await settle_banner(page)
                await page.locator('button[aria-controls="mobile-navigation"]').click()
                panel = page.locator("#mobile-navigation")
                await expect(panel.get_by_role("link", name="Flashcards", exact=True)).to_be_visible()
                await panel.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
                await page.screenshot(path=str(S / f"menu-{w}x{h}.png"))
                m = await page.evaluate(MENU_JS)
                # every item reachable everywhere; on tablets in portrait the whole menu shows without scrolling
                mok = m["panelBottom"] <= m["limit"] + 1 and m["alpha"] == "1" and not m["cut"] and m["items"] >= 14 and (h < 1000 or m["scrolls"] <= 0)
                bad += 0 if mok else 1
                print(("ok  " if mok else "BAD ") + f"{w}x{h} menu {m}")
            await ctx.close()
        await b.close()
    sys.exit(1 if bad else 0)

asyncio.run(main())
