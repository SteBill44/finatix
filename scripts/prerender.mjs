#!/usr/bin/env node
/**
 * SPA prerenderer. Two passes over the public routes in seo-routes.mjs:
 *
 *   1. Static head (always runs, needs no browser): writes dist/<route>/index.html
 *      with that route's own title, description, canonical URL and social tags.
 *   2. Full render (only when a headless browser is available): replaces those
 *      files with the fully rendered page so crawlers see real content.
 *
 * If pass 2 cannot run, the build still succeeds and a loud warning says so.
 * Set PRERENDER_CHROMIUM_PATH to point at a Chromium binary if needed.
 *
 * Usage:
 *   node scripts/prerender.mjs           # assumes dist/ already built
 *   node scripts/prerender.mjs --build   # runs vite build first
 */

import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ROUTES, ROUTE_META, applyRouteHead } from './seo-routes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}`;
const BUILD_FLAG = process.argv.includes('--build');

/** A warning nobody can miss in a long build log. */
function loudWarning(title, lines) {
  const bar = '!'.repeat(72);
  console.warn(`\n${bar}\n!!  ${title}`);
  for (const line of lines) console.warn(`!!  ${line}`);
  console.warn(`${bar}\n`);
}

// Phrases that indicate a page failed to load its data — don't save these
const ERROR_PHRASES = [
  'course not found',
  "this course doesn't exist",
  'page not found',
  '404',
  'something went wrong',
];

async function waitForServer(url, maxMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // server not ready yet
    }
    await new Promise(r => setTimeout(r, 400));
  }
  throw new Error(`Preview server at ${url} did not start within ${maxMs}ms`);
}

function routeToFilePath(route) {
  if (route === '/') return path.join(DIST, 'index.html');
  const segments = route.replace(/^\//, '').split('/');
  return path.join(DIST, ...segments, 'index.html');
}

function hasErrorContent(text) {
  const lower = text.toLowerCase();
  return ERROR_PHRASES.some(phrase => lower.includes(phrase));
}

/** Pass 1: per-route head tags on the app shell. Returns route -> html. */
function writeStaticHeadPages(shell) {
  const pages = new Map();
  const problems = [];
  for (const route of ROUTE_META) {
    const { html, missing } = applyRouteHead(shell, route);
    if (missing.length) problems.push(`${route.path}: ${missing.join(', ')}`);
    pages.set(route.path, html);
    const outPath = routeToFilePath(route.path);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html, 'utf8');
  }
  if (problems.length) {
    loudWarning('SOME HEAD TAGS WERE NOT FOUND IN index.html', problems);
  }
  return pages;
}

async function main() {
  if (BUILD_FLAG || !fs.existsSync(DIST)) {
    console.log('→ Building...');
    execSync('npx vite build', { cwd: ROOT, stdio: 'inherit' });
  }

  const shell = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  if (!/<div id="root">\s*<\/div>/.test(shell)) {
    loudWarning('PRERENDER SKIPPED: dist/index.html IS ALREADY PRERENDERED', [
      'Run a fresh build (npm run build) rather than the prerender step on its own.',
    ]);
    return;
  }

  const staticPages = writeStaticHeadPages(shell);
  console.log(`→ Static head tags written for ${staticPages.size} routes.`);

  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    loudWarning('FULL PRERENDER SKIPPED: playwright is not installed here', [
      `${staticPages.size} routes keep their own title, description and canonical URL,`,
      'but their page content is NOT in the HTML: it appears only after JavaScript runs.',
    ]);
    return;
  }

  console.log(`→ Starting preview server on :${PORT}...`);
  const server = spawn(
    'node',
    ['node_modules/.bin/vite', 'preview', '--port', String(PORT), '--host', '127.0.0.1'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: false }
  );
  server.stdout.on('data', d => process.stdout.write(`  [vite] ${d}`));
  server.stderr.on('data', d => process.stderr.write(`  [vite] ${d}`));

  let browser;
  try {
    await waitForServer(BASE_URL);
    console.log('→ Server ready.\n');

    const explicitChromium = process.env.PRERENDER_CHROMIUM_PATH;
    browser = await chromium.launch({
      ...(explicitChromium ? { executablePath: explicitChromium } : {}),
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });

    // Block third-party tracking only — let Supabase through so content loads
    await context.route(/analytics|hotjar|intercom|segment|google-analytics|googletagmanager/, route =>
      route.abort()
    );

    let passed = 0;
    let skipped = 0;
    let failed = 0;

    for (const route of ROUTES) {
      const url = `${BASE_URL}${route}`;
      const page = await context.newPage();
      page.on('pageerror', () => {}); // suppress JS errors from blocked network calls

      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });

        // Wait for any loading spinners to clear (data-fetching pages)
        await page.waitForFunction(() => {
          const spinner = document.querySelector('.animate-spin');
          return !spinner;
        }, { timeout: 15_000 }).catch(() => {});

        // Give useEffect hooks (SEOHead, JsonLd) time to settle
        await page.waitForTimeout(600);

        const html = await page.evaluate(() => document.documentElement.outerHTML);
        const visibleText = await page.evaluate(() => document.body.innerText);

        const outPath = routeToFilePath(route);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });

        if (hasErrorContent(visibleText)) {
          // Page loaded but its data failed: keep the static-head page so the
          // route still has its own metadata and React can recover client-side
          fs.writeFileSync(outPath, staticPages.get(route), 'utf8');
          console.log(`  ↩  ${route.padEnd(30)} → fallback (data unavailable)`);
          skipped++;
        } else {
          fs.writeFileSync(outPath, `<!DOCTYPE html>\n${html}`, 'utf8');
          console.log(`  ✓  ${route.padEnd(30)} → ${path.relative(ROOT, outPath)}`);
          passed++;
        }
      } catch (err) {
        console.error(`  ✗  ${route.padEnd(30)} ERROR: ${err.message}`);
        // The static-head page from pass 1 stays in place for this route
        failed++;
      } finally {
        await page.close();
      }
    }

    console.log(`\n→ Done. ${passed} prerendered, ${skipped} fallback, ${failed} error.\n`);
    if (skipped || failed) {
      loudWarning('PRERENDER INCOMPLETE', [
        `${skipped + failed} of ${ROUTES.length} routes have head tags only, without page content.`,
      ]);
    }
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch(err => {
  // Prerendering is a progressive enhancement: if no headless browser is
  // available in the build environment, ship the build rather than failing
  // the whole deployment, but say so where it will be seen.
  loudWarning('FULL PRERENDER SKIPPED: the headless browser could not run', [
    String(err?.message || err).split('\n')[0],
    'Routes written before the failure keep their own title, description and',
    'canonical URL, but page content is NOT in the HTML for the rest.',
  ]);
  process.exit(0);
});
