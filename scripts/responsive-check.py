"""Responsive cut-off check for the public pages.

Run against the dev server:  python3 scripts/responsive-check.py
At eight phone and tablet sizes it scrolls each page to its end and fails when
the page scrolls sideways, text is clipped or runs off the screen, the bottom
bars (navigation, purchase bar, cookie banner) overlap each other, any footer
text sits behind a bar, the homepage headline needs more than two lines, or the
open phone menu's Sign in / Create account buttons end behind a bar.
"""
import asyncio, sys, json
from pathlib import Path
from playwright.async_api import async_playwright, expect
S = Path("/tmp/browser/responsive/screenshots"); S.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)
BASE="http://localhost:8080"
SIZES=[(320,568),(375,667),(390,844),(844,390),(768,1024),(820,1180),(1024,768),(1180,820)]
PAGES=["/","/courses/scs-strategic-case-study","/courses","/courses?case=1","/courses/e1-managing-finance","/pricing","/cima-journey"]
JS = """() => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const out = {};
  out.hscroll = document.documentElement.scrollWidth - vw;
  const r = (el) => el ? el.getBoundingClientRect() : null;
  const vis = (el) => el && el.offsetHeight > 0;
  const nav = document.querySelector('nav[aria-label="Main"]');
  const cookie = document.querySelector('[aria-label="Cookie choices"]');
  const cookieCard = cookie ? cookie.querySelector('.rounded-lg') : null;
  const footer = document.querySelector('footer');
  const bars = [];
  if (vis(nav)) bars.push(['nav', r(nav)]);
  if (vis(cookieCard)) bars.push(['cookie', r(cookieCard)]);
  const purchase = [...document.querySelectorAll('div.fixed')].find(d => /Register interest|Buy this course/.test(d.textContent) && d.offsetHeight>0);
  if (purchase) bars.push(['purchase', r(purchase)]);
  out.bars = bars.map(([n,b]) => [n, Math.round(b.top), Math.round(b.bottom)]);
  // bars must not overlap each other and must be inside the viewport
  out.barOverlap = [];
  for (let i=0;i<bars.length;i++) for (let j=i+1;j<bars.length;j++) {
    const a=bars[i][1], b=bars[j][1];
    if (Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1) out.barOverlap.push(bars[i][0]+'/'+bars[j][0]);
  }
  out.barsBelowViewport = bars.filter(([n,b]) => b.bottom > vh + 1).map(b=>b[0]);
  // footer text must be above the top-most bar when scrolled to the end
  const top = Math.min(vh, ...bars.map(([n,b]) => b.top));
  const texts = footer ? [...footer.querySelectorAll('a, p, span, li')].filter(e => e.offsetHeight>0 && e.children.length===0 && e.textContent.trim()) : [];
  out.footerHidden = texts.filter(e => r(e).bottom > top + 1).map(e => e.textContent.trim().slice(0,40));
  // clipped text: elements whose content is wider than their box and that hide overflow
  out.clipped = [...document.querySelectorAll('main *, footer *, nav *')].filter(e => {
    if (!e.offsetHeight || e.closest('.sr-only')) return false;
    const cs = getComputedStyle(e);
    const hasText = [...e.childNodes].some(n => n.nodeType===3 && n.textContent.trim());
    if (!hasText) return false;
    const box = r(e);
    if (box.right > vw + 1 || box.left < -1) return true;
    return (cs.textOverflow==='ellipsis' || cs.webkitLineClamp!=='none') && (e.scrollWidth > e.clientWidth+1 || e.scrollHeight > e.clientHeight+1);
  }).map(e => (e.textContent||'').trim().slice(0,40)).slice(0,8);
  return out;
}"""
async def main():
    bad=0
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for (w,h) in SIZES:
            ctx = await b.new_context(viewport={"width":w,"height":h}, has_touch=w<1024)
            page = await ctx.new_page()
            page.on("pageerror", lambda e: print("PAGEERROR:", e))
            for path in PAGES:
                await page.goto(BASE+path, wait_until="domcontentloaded")
                await expect(page.locator("footer")).to_be_visible()
                await expect(page.get_by_role("region", name="Cookie choices")).to_be_visible()
                if w < 1024:
                    await expect(page.locator('nav[aria-label="Main"]')).to_be_visible()
                if "/courses/e1-" in path and w < 1024:
                    await expect(page.get_by_role("button", name="Register interest").or_(page.get_by_role("button", name="Buy this course")).last).to_be_visible()
                await page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                await page.wait_for_function("Math.abs(window.scrollY + window.innerHeight - document.documentElement.scrollHeight) < 2")
                res = await page.evaluate(JS)
                ok = res["hscroll"]<=0 and not res["barOverlap"] and not res["footerHidden"] and not res["clipped"] and not res["barsBelowViewport"]
                if not ok: bad+=1
                print(("ok  " if ok else "BAD ")+f"{w}x{h} {path} {'' if ok else json.dumps(res)}")
                if path=="/" :
                    # hero
                    await page.evaluate("window.scrollTo(0,0)")
                    hero = await page.evaluate("""() => { const h=document.getElementById('hero-title'); const p=h.parentElement.querySelector('p'); const lh=parseFloat(getComputedStyle(h).lineHeight); return {lines: Math.round(h.offsetHeight/lh), hf: parseFloat(getComputedStyle(h).fontSize), pf: parseFloat(getComputedStyle(p).fontSize), over: h.scrollWidth>h.clientWidth+1 || [...h.children].some(s=>s.getBoundingClientRect().right>document.documentElement.clientWidth)} }""")
                    hok = hero["lines"]<=2 and hero["hf"]>hero["pf"] and not hero["over"]
                    if not hok: bad+=1
                    print(("ok  " if hok else "BAD ")+f"{w}x{h} hero {hero}")
            # menu check
            if w < 1024:
                await page.goto(BASE+"/", wait_until="domcontentloaded")
                await expect(page.get_by_role("region", name="Cookie choices")).to_be_visible()
                await page.locator('button[aria-controls="mobile-navigation"]').click()
                panel = page.locator("#mobile-navigation")
                await expect(panel).to_be_visible()
                await panel.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
                await panel.evaluate("e => e.scrollTop = e.scrollHeight")
                m = await page.evaluate("""() => { const p=document.getElementById('mobile-navigation').getBoundingClientRect(); const c=document.querySelector('[aria-label="Cookie choices"] .rounded-lg').getBoundingClientRect(); const n=document.querySelector('nav[aria-label="Main"]').getBoundingClientRect(); const btns=[...document.querySelectorAll('#mobile-navigation a')].filter(a=>/Sign in|Create account/.test(a.textContent)).map(a=>a.getBoundingClientRect()); return {panelBottom: Math.round(p.bottom), cookieTop: Math.round(c.top), navTop: Math.round(n.top), btns: btns.map(b=>[Math.round(b.top),Math.round(b.bottom)])} }""")
                lim=min(m["cookieTop"],m["navTop"])
                mok = m["panelBottom"]<=lim+1 and len(m["btns"])>=2 and all(bt[1]<=lim+1 and bt[0]>=64 for bt in m["btns"])
                if not mok: bad+=1
                print(("ok  " if mok else "BAD ")+f"{w}x{h} menu {m}")
                await page.screenshot(path=str(S/f"menu-{w}.png"))
            await ctx.close()
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())
