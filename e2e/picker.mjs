// Entirely synthetic account export. Run after building, or pass the site's root.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const root = new URL(process.argv[2] || '../dist/', import.meta.url);
const browser = await chromium.launch({ executablePath: process.env.CHATOGRAPH_CHROME || undefined });
const title = 'Алёна <img src=x> ' + 'PrivateGroup'.repeat(8);
const message = (year, id) => ({
  id, type: 'message', from: 'SecretUser', text: 'PrivateBody', date: year + '-01-01T00:00:00',
});
const call = { type: 'service', action: 'phone_call', actor: 'SecretUser', date: '2023-02-01T10:00:00' };
const chats = Array.from({ length: 205 }, (_, i) => ({
  name: 'Chat ' + (i + 1), type: 'personal_chat',
  messages: [message(2024, 1), message(2024, 2), message(2024, 3), message(2025, 4)],
}));
const archive = {
  chats: { list: [...chats, { name: 'Calls', type: 'personal_chat', messages: [call] }] },
  left_chats: { list: [{ name: title, type: 'private_group',
    messages: [call, message(2023, 1), message(2023, 2), message(2025, 3)] }] },
};

async function check(locale, width, tg = false) {
  const phone = width < 600;
  const context = await browser.newContext({
    locale, viewport: { width, height: 740 }, isMobile: phone, hasTouch: phone,
    colorScheme: phone ? 'dark' : 'light', reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const issues = [];
  page.on('pageerror', err => issues.push(String(err)));
  if (tg) await page.addInitScript(() => {
    window.events = [];
    window.TelegramWebviewProxy = { postEvent: (name, data) => window.events.push([name, JSON.parse(data)]) };
  });
  const tgBack = () => page.evaluate(() => Telegram.WebView.receiveEvent('back_button_pressed', {}));
  const backVisible = () => page.evaluate(() =>
    window.events.filter(([key]) => key === 'web_app_setup_back_button').at(-1)?.[1].is_visible);
  const el = s => page.locator(s);
  const rows = el('.picker button');
  const search = el('#picker-search');
  const year = el('#picker-year');
  const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const privateData = /PrivateGroup|SecretUser|PrivateBody|SecretLaunch|ал[её]на|%D0%B0%D0%BB/i;
  const checkPrivate = async () => assert.doesNotMatch(await page.evaluate(() =>
    JSON.stringify([location.href, history.state, localStorage, sessionStorage, window.events])), privateData);

  const entry = tg ? 'telegram/index.html#tgWebAppVersion=9.0&tgWebAppData=SecretLaunch' : 'index.html';
  await page.goto(new URL(entry, root).href);
  await el('#file-mode').click();
  page.on('request', req => issues.push('Unexpected request ' + req.resourceType()));
  await context.setOffline(true);
  await el('#chat-file').setInputFiles({
    name: 'result.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(archive)),
  });
  await search.waitFor();
  assert.equal(new URL(page.url()).hash, '#picker');
  assert.equal(await rows.count(), 20);
  assert.match(await el('#picker-results').innerText(), /207/);
  assert(await el('#picker-prev').isDisabled());
  await fits();
  await el('#picker-next').click();
  assert.equal(await rows.first().locator('bdi').innerText(), 'Chat 21');
  await rows.first().click();
  await el('#back-to-chats').waitFor();
  assert.equal(new URL(page.url()).hash, '#chat');
  assert.equal(await el('#period').inputValue(), '2025');
  if (tg) await tgBack();
  else await page.goBack();
  await search.waitFor();
  assert.equal(await rows.first().locator('bdi').innerText(), 'Chat 21');
  await el('#picker-prev').click();
  assert.equal(await rows.first().locator('bdi').innerText(), 'Chat 1');
  for (let i = 0; i < 10; i++) await el('#picker-next').click();
  assert(await el('#picker-next').isDisabled());
  assert.equal(await rows.count(), 7);
  assert(await rows.last().isDisabled());
  assert.equal(await el('.picker img').count(), 0);
  await fits();

  await search.fill('  аЛеНа ');
  assert.equal(await rows.count(), 1);
  assert.equal(await rows.locator('bdi').textContent(), title);
  assert.match(await rows.locator('span').innerText(), /^3\D/);
  await year.selectOption('2024');
  assert.equal(await rows.count(), 0);
  assert.match(await el('#picker-results').innerText(), locale === 'ru-RU' ? /не найдены/ : /No chats/);
  await el('#picker-clear').click();
  assert.equal(await search.inputValue(), '');
  assert.equal(await year.inputValue(), 'all');
  await year.selectOption('2023');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.locator('span').innerText(), /^2\D/);
  await search.fill('Алёна');
  await el('.top-actions button').click();
  assert.equal(await search.inputValue(), 'Алёна');
  assert.equal(await year.inputValue(), '2023');
  await fits();
  await checkPrivate();
  await rows.click();
  await el('#back-to-chats').waitFor();
  assert.equal(await el('#period').inputValue(), '2023');
  assert.equal(await el('.kpi-hero b').innerText(), '2');
  await checkPrivate();
  if (tg) {
    assert.equal(await backVisible(), true);
    await tgBack();
  } else await el('#back-to-chats').click();
  await search.waitFor();
  assert.equal(new URL(page.url()).hash, '#picker');
  assert.equal(await search.inputValue(), 'Алёна');
  assert.equal(await year.inputValue(), '2023');
  if (!tg) {
    await page.goBack();
    await el('.hero h1').waitFor();
    await page.goForward();
    await search.waitFor();
    assert.equal(await search.inputValue(), 'Алёна');
    assert.equal(await year.inputValue(), '2023');
  }
  if (tg) {
    assert.equal(await backVisible(), true);
    await tgBack();
  } else await el('#picker-reset').click();
  await el('.hero h1').waitFor();
  if (tg) assert.equal(await backVisible(), false);
  assert.equal(await rows.count(), 0);
  assert.doesNotMatch(await el('body').innerText(), privateData);
  // An explicit reset must also forget the archive on history traversal.
  await page.goBack();
  await page.waitForFunction(() => !location.hash);
  assert.equal(await search.count(), 0);
  assert.doesNotMatch(await el('body').innerText(), privateData);
  await checkPrivate();
  assert.deepEqual(issues, []);
  await context.close();
  console.log('ok picker', locale, width, tg ? 'Telegram simulation' : 'web');
}

try {
  await check('ru-RU', 320);
  await check('ru-RU', 390, true);
  await check('en-US', 1280);
} finally {
  await browser.close();
}
