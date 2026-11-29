// Shoots the material the video is cut from: the real landing page at phone width,
// the drop zone while a file hovers over it, and the real "reading the file" screen.
// Also copies the product's fonts next to the video so that both use the same files.
//
//   npm run build            (in the repository root, with CHATOGRAPH_SITE set)
//   npm run assets           (here)
//
// Playwright is taken from wherever it is installed (PLAYWRIGHT_PATH, the project, or
// globally); it is not a dependency of the video itself.

import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, copyFile, access } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const promo = path.resolve(here, '..');
const repo = path.resolve(promo, '..');
const site = path.join(repo, 'dist', 'index.html');

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const tries = [process.env.PLAYWRIGHT_PATH, 'playwright'];
  try {
    tries.push(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright'));
  } catch {}
  for (const id of tries) {
    if (!id) continue;
    try {
      return require(id);
    } catch {}
  }
  throw new Error('Playwright not found: install it (npm i -g playwright) or set PLAYWRIGHT_PATH');
}

// The viewport is a 9:16 phone, so one screen of the page fills a 9:16 frame exactly.
const VIEW = { w: 360, h: 640, dpr: 3 };
const LANDING_H = 1100;

await access(site).catch(() => {
  throw new Error('dist/index.html is missing: run "npm run build" in the repository root first');
});
await mkdir(path.join(promo, 'public', 'page'), { recursive: true });
await mkdir(path.join(promo, 'public', 'fonts'), { recursive: true });
await mkdir(path.join(promo, 'src', 'generated'), { recursive: true });

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: VIEW.w, height: VIEW.h },
  deviceScaleFactor: VIEW.dpr,
  locale: 'ru-RU',
  colorScheme: 'light',
  reducedMotion: 'reduce', // the preview on the page shows its finished first card instead of a random frame
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto('file://' + site);
await page.waitForSelector('.drop');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);

const rect = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.x, y: b.y + scrollY, w: b.width, h: b.height };
  }, sel);

// 1. The landing page, from the top to below the drop zone.
await page.screenshot({ path: path.join(promo, 'public', 'page', 'landing.png'), fullPage: true, clip: { x: 0, y: 0, width: VIEW.w, height: LANDING_H } });
const drop = await rect('.drop');
const h1 = await rect('h1');
const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// 2. The same drop zone while a file is dragged over it. The state is set by the page's
// own dragenter handler, not by this script.
await page.evaluate(() => {
  const dt = new DataTransfer();
  dt.items.add(new File(['{}'], 'result.json', { type: 'application/json' }));
  window.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true }));
});
await page.waitForFunction(() => document.querySelector('.drop').classList.contains('is-over'));
await page.waitForTimeout(350); // let the colour transition finish
const pad = 10;
// Whole CSS pixels, so the overlay lands on the device-pixel grid of the first screenshot.
const dropClip = { x: Math.floor(drop.x - pad), y: Math.floor(drop.y - pad), w: Math.ceil(drop.w + pad * 2) + 1, h: Math.ceil(drop.h + pad * 2) + 1 };
await page.screenshot({ path: path.join(promo, 'public', 'page', 'drop-over.png'), fullPage: true, clip: { x: dropClip.x, y: dropClip.y, width: dropClip.w, height: dropClip.h } });
const dropOverTitle = await page.evaluate(() => document.querySelector('.drop-title').textContent);

// 3. The "reading the file" screen. Reading is made to hang so that the screen stays;
// everything on it is drawn by the page.
await page.evaluate(() => {
  const never = () => new Promise(() => {});
  Blob.prototype.text = never;
  Blob.prototype.arrayBuffer = never;
});
await page.setInputFiles('#chat-file', { name: 'result.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
await page.waitForSelector('.spinner');
await page.evaluate(() => window.scrollTo(0, 0));
const spinner = await rect('.spinner');
const spinnerStyle = await page.evaluate(() => {
  const cs = getComputedStyle(document.querySelector('.spinner'));
  return { track: cs.borderRightColor, hot: cs.borderTopColor, border: parseFloat(cs.borderTopWidth) };
});
const loadingText = await page.evaluate(() => document.querySelector('main p').textContent);
await page.addStyleTag({ content: '.spinner{visibility:hidden}' }); // the video draws its own turning ring in this place
await page.screenshot({ path: path.join(promo, 'public', 'page', 'loading.png'), clip: { x: 0, y: 0, width: VIEW.w, height: VIEW.h } });
await browser.close();

const layout = { view: VIEW, landingHeight: LANDING_H, background, h1, drop, dropClip, dropOverTitle, spinner, spinnerStyle, loadingText };
await writeFile(path.join(promo, 'src', 'generated', 'layout.json'), JSON.stringify(layout, null, 2) + '\n');

// 4. Fonts: the same subsets the site inlines (see FONTS in build.mjs).
const FONTS = [
  { family: 'Unbounded', pkg: 'unbounded', weight: '200 900', subsets: ['latin', 'cyrillic', 'cyrillic-ext'] },
  { family: 'Onest', pkg: 'onest', weight: '100 900', subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'] },
];
const faces = [];
for (const f of FONTS) {
  const dir = path.join(repo, 'node_modules', '@fontsource-variable', f.pkg);
  const index = await readFile(path.join(dir, 'index.css'), 'utf8');
  for (const subset of f.subsets) {
    const m = new RegExp(`/\\* ${f.pkg}-${subset}-wght-normal \\*/[^}]*unicode-range:\\s*([^;]+);`).exec(index);
    if (!m) throw new Error(`unicode-range not found for ${f.pkg}/${subset}`);
    const file = `${f.pkg}-${subset}-wght-normal.woff2`;
    await copyFile(path.join(dir, 'files', file), path.join(promo, 'public', 'fonts', file));
    faces.push({ family: f.family, weight: f.weight, file, unicodeRange: m[1].trim() });
  }
}
await writeFile(path.join(promo, 'src', 'generated', 'fonts.json'), JSON.stringify(faces, null, 2) + '\n');

console.log('page: landing.png, drop-over.png, loading.png · fonts:', faces.length, '· layout.json');
console.log(JSON.stringify({ drop, spinner, dropOverTitle, loadingText }));
