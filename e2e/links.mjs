// A synthetic sender and an independent recipient. Without an argument, serve
// the built files from memory under an HTTPS origin. Nothing is posted to a bot.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { decodeGift } from '../src/gift/link.js';
import { decodeCard } from '../src/gift/card-link.js';

const root = new URL(process.argv[2] || 'https://local.invalid/Chatograf/');
const browser = await chromium.launch({executablePath:process.env.CHATOGRAPH_CHROME || undefined});
const data = {type:'personal_chat', name:'SecretName', messages:Array.from({length:48},(_,i) => ({
  id:i+1, type:'message', date:new Date(Date.UTC(2026,1,24,11,i,0)).toISOString().slice(0,19),
  from:i%2 ? 'FirstSecret' : 'SecondSecret', from_id:'PrivateId' + i%2, text:'SensitiveWord 😂',
}))};
const hidden = /Secret|SensitiveWord|PrivateId|MockLaunch/i;
async function check(width, locale, telegram) {
  const issues = [];
  const context = async () => {
    const c = await browser.newContext({locale, viewport:{width,height:740}, isMobile:width < 700,
      reducedMotion:'reduce', hasTouch:width < 700, acceptDownloads:true});
    const page = await c.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => issues.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') issues.push(m.text()); });
    if (!process.argv[2]) await c.route('**/*',async r => {
      const path = new URL(r.request().url()).pathname;
      const file = path.endsWith('/gift/') ? 'gift/' : path.endsWith('/telegram/') ? 'telegram/' : '';
      await r.fulfill({ contentType:'text/html', body:await readFile(new URL('../dist/'+file+'index.html',import.meta.url)) });
    });
    return page;
  };
  const fits = async page => assert(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog')].every(d => d.scrollWidth <= d.clientWidth)));
  const sender = await context();
  const el = s => sender.locator(s);
  await sender.addInitScript(tg => {
    window.sent = [];
    window.events = [];
    Object.defineProperty(navigator,'share',{value:async obj => window.sent.push(obj)});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text => {
      if (window.deny) throw Error();
      window.copied = text;
    }}});
    if (tg) window.TelegramWebviewProxy = {postEvent:(key,data) => window.events.push([key,JSON.parse(data)])};
  },telegram);
  await sender.goto(new URL(telegram ? 'telegram/#tgWebAppVersion=9.0&tgWebAppData=MockLaunch' : '?private=MockLaunch',root).href);
  sender.on('request',req => { if (req.url().startsWith('http')) issues.push('Sender network request'); });
  await sender.context().setOffline(true);
  await el('#chat-file').setInputFiles({name:'result.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await el('#gift-open').click();
  assert.equal(await el('#gift-link').getAttribute('aria-pressed'),'true');
  await el('#gift-html').click();
  await el('#gift-names').check();
  assert.match(await el('.gift-preview iframe').getAttribute('srcdoc'), hidden);
  await el('#gift-link').click();
  assert(!await el('#gift-names').isVisible());
  const expected = await el('.gift-preview iframe').getAttribute('srcdoc');
  assert.doesNotMatch(expected,hidden);
  assert.equal(await sender.evaluate(()=>window.sent.length),0);
  await el('#gift-copy').click();
  const link = await sender.evaluate(()=>window.copied);
  assert.doesNotMatch(link,hidden);
  const url = new URL(link);
  assert.equal(url.search,'');
  assert.equal(url.protocol,'https:');
  assert.match(url.pathname,/\/gift\/$/);
  if (process.argv[2]) assert.equal(url.origin + url.pathname, new URL('gift/',root).href);
  assert.match(url.hash,/^#r-[\w-]+$/);
  const decoded = decodeGift(url.hash.slice(3));
  assert.equal(decoded.stats.totals.messages,48);
  assert.doesNotMatch(JSON.stringify(decoded),hidden);
  await el('#gift-send-link').click();
  assert.deepEqual(await sender.evaluate(()=>window.sent),[{url:link}]);
  await el('.gift-qr summary').click();
  await el('.gift-qr svg').waitFor();
  await fits(sender);
  await sender.evaluate(()=>{window.deny=true;});
  await el('#gift-copy').click();
  assert.equal(await el('.link-manual').inputValue(),link);
  await el('#gift-close').click();
  await el('.bar .logo').click();
  await el('#paste-mode').click();
  await el('#paste-text').fill('FirstSecret:\nSensitiveWord 😂\n\nSecondSecret:\nSensitiveWord? 😂');
  await el('#paste-run').click();
  await el('#clip-save:enabled').waitFor();
  await el('.clip-link > summary').click();
  await el('#gift-send-link').click();
  const card = await sender.evaluate(()=>window.sent.at(-1).url);
  assert.match(card,/#c-[\w-]+$/);
  assert.doesNotMatch(JSON.stringify(decodeCard(new URL(card).hash.slice(3))),hidden);
  assert.doesNotMatch(await sender.evaluate(()=>JSON.stringify([localStorage,sessionStorage,window.events])),hidden);
  await sender.context().close();

  const receiver = await context();
  const requests = [];
  receiver.on('request',req => { if (req.url().startsWith('http')) requests.push(req.url()); });
  await receiver.goto(link);
  await receiver.context().setOffline(true);
  const frame = receiver.locator('iframe');
  assert.equal(await frame.getAttribute('srcdoc'),expected);
  const sections = receiver.frameLocator('iframe').locator('section');
  await sections.first().waitFor();
  assert.equal(await sections.count(),6);
  for(let i=0;i<6;i++) {
    await sections.nth(i).locator('.next').click();
    assert.equal(receiver.url(),link);
  }
  await fits(receiver);
  await receiver.locator('.reader-actions button').last().click();
  assert.notEqual(await receiver.locator('html').getAttribute('lang'),locale.slice(0,2));
  const [html] = await Promise.all([receiver.waitForEvent('download'),receiver.locator('#receive-save').click()]);
  assert.doesNotMatch(await readFile(await html.path(),'utf8'),hidden);
  await receiver.goto(card);
  await receiver.locator('.reader-card img').waitFor();
  await fits(receiver);
  const [png] = await Promise.all([receiver.waitForEvent('download'),receiver.locator('#receive-save').click()]);
  assert.equal((await readFile(await png.path())).readUInt32BE(16),1080);
  await receiver.goto(link.slice(0,link.indexOf('#')) + '#r-invalid');
  await receiver.locator('.reader-error').waitFor();
  assert.equal(await receiver.locator('iframe,img,#receive-save').count(),0);
  assert.deepEqual(await receiver.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
  assert.deepEqual(requests,[url.origin+url.pathname]);
  assert.deepEqual(issues,[]);
  await receiver.context().close();
  console.log('ok links',width,locale,telegram?'Telegram simulation':'web');
}
try {
  await check(320,'ru-RU',true);
  await check(390,'en-US',false);
  await check(1280,'ru-RU',false);
} finally {
  await browser.close();
}
