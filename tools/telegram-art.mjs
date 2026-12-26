// Render the BotFather profile assets with the same vector art and fonts as the app.
// Run with Node.js and Playwright installed. CHATOGRAPH_CHROME can point to local Chrome.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { fontsCss, ICON } from '../build.mjs';
import { coverArt } from '../src/gift/art.js';

const css = await fontsCss();
const brand = `<img alt="" src="${ICON}">`;
const profile = `<header>${brand}Чатограф</header>
  <h1>Ваш чат<br><span>за год</span></h1>
  <p>Итоги без загрузки<br>переписки на сервер</p>
  ${coverArt()}`;

const browser = await chromium.launch({ executablePath: process.env.CHATOGRAPH_CHROME || undefined });
try {
  for (const [file, height, html] of [['avatar', 640, brand], ['description', 360, profile]]) {
    const page = await browser.newPage({ viewport: { width: 640, height }, offline: true, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html lang="ru"><meta charset="utf-8"><style>
      ${css}
      body { margin:0; color:white; background:#2b2be8; }
      /* Visually centre the white balloon in Telegram's round crop. */
      body > img { display:block; width:640px; height:640px; position:absolute; top:22px; }
      header { position:absolute; left:31px; top:32px; display:flex; gap:7px; align-items:center;
        font:650 22px/1 Unbounded; letter-spacing:-.03em; }
      header img { width:42px; height:42px; }
      h1 { position:absolute; top:103px; left:36px; margin:0;
        font:800 50px/1.09 Unbounded; letter-spacing:-.022em; }
      span { color:#ffd43a; }
      p { position:absolute; left:38px; bottom:40px; margin:0; font:500 23px/1.2 Onest; }
      svg { position:absolute; right:12px; top:41px; width:314px; }
    </style><body>${html}</body></html>`);
    await page.evaluate(async () => {
      await Promise.all([...document.images].map(image => image.decode()));
      await document.fonts.ready;
      if (document.querySelector('h1') &&
          (!document.fonts.check('800 50px Unbounded', 'Ваш чат') || !document.fonts.check('500 23px Onest', 'переписка'))) {
        throw new Error('Missing Cyrillic fonts');
      }
    });
    const path = fileURLToPath(new URL(`../docs/img/telegram-${file}.png`, import.meta.url));
    await page.screenshot({ path });
    await page.close();
  }
} finally {
  await browser.close();
}
