// Synthetic selections only. Works with local files, or against a published
// copy by passing the site's HTTPS root as the first argument.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, mkdtemp, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { demoChat } from '../src/core/demo.js';
import { toTelegramHtmlPages } from '../tools/fixtures.mjs';

const root = new URL(process.argv[2] || '../dist/', import.meta.url);
const browser = await chromium.launch({executablePath:process.env.CHATOGRAPH_CHROME || undefined});
const dir = await mkdtemp(join(tmpdir(), 'chatograph-folder-'));
const privateData = /PrivateUser|SecretBody|SecretLaunch|SecondUser|bananas/;
const sample = 'PrivateUser:\nSecretBody bananas? 😂\n\nbananas\n\nSecondUser:\nАга 😂';
async function check(locale, width, tg) {
  const ctx = await browser.newContext({locale, viewport:{width,height:760}, reducedMotion:'reduce',
    colorScheme:tg?'dark':'light',isMobile:tg,hasTouch:tg,acceptDownloads:true});
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', err => problems.push(String(err)));
  page.on('console', m => {if (m.type()==='error') problems.push(m.text());});
  if (tg) await page.addInitScript(() => {
    window.events = [];
    window.TelegramWebviewProxy = {postEvent:(key,data)=>window.events.push([key,JSON.parse(data)])};
  });
  page.setDefaultTimeout(7500);
  const el = s => page.locator(s);
  const fits = async () => assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const paste = async value => page.evaluate(s=>{
    const clip = new DataTransfer();
    clip.setData('text/plain',s);
    window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clip,bubbles:true,cancelable:true}));
  },value);
  await page.goto(new URL(tg ? 'telegram/index.html#tgWebAppVersion=9.0&tgWebAppData=SecretLaunch' : 'index.html',root).href);
  await el('.hero h1').waitFor();
  page.on('request',req=>{ if(/^https?:/.test(req.url())) problems.push('unexpected request'); });
  await ctx.setOffline(true);
  await fits();
  assert.equal(await el('#paste-text').isVisible(),tg || width<=760);
  await paste('   ');
  assert(await el('#paste-run').isDisabled());
  await paste(sample);
  assert.equal(await el('#paste-text').inputValue(),sample);
  await el('#paste-run').click();
  await el('#clip-save:enabled').waitFor();
  assert.deepEqual(await el('.clip-totals strong').allTextContents(),['4','2','2','1']);
  assert.match(await el('.clip-data').innerText(),/PrivateUser/);
  assert.doesNotMatch(await el('.clip-card').innerText(),privateData);
  assert.equal(await el('#paste-text').count(),0);
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,window.events,history.state,location.href])),privateData);
  if (width <= 760) {
    await el('#clip-jump').click();
    assert.equal(await page.evaluate(()=>document.activeElement.matches('.clip-card h2')),true);
  }
  await fits();
  const [download] = await Promise.all([page.waitForEvent('download'), el('#clip-save').click()]);
  const data = await readFile(await download.path());
  assert.equal(data.readUInt32BE(16),1080);
  assert.equal(data.readUInt32BE(20),1350);
  assert.equal(download.suggestedFilename(),'chatograph-excerpt.png');
  // Additions stay in this report and can be removed without the transcript.
  await el('#clip-add').click();
  await el('#paste-text').fill('  ' + sample + '\n');
  await el('#paste-run').click();
  await el('.clip-error').waitFor();
  assert.match(await el('.clip-error').innerText(),/уже учтён|Already counted/);
  assert.equal(await el('#paste-text').inputValue(),'');
  assert.deepEqual(await el('.clip-totals strong').allTextContents(),['4','2','2','1']);
  await el('#paste-text').fill('bananas 😍!');
  await el('#paste-run').click();
  await el('.clip-parts summary').waitFor();
  await el('#clip-save:enabled').waitFor();
  assert.deepEqual(await el('.clip-totals strong').allTextContents(),['5','3','2','1']);
  assert.match(await el('.clip-data').innerText(),/фрагменты с именами|excerpts with names/);
  await el('.top-actions button').click();
  assert.match(await el('.clip-parts summary').innerText(),/^2/);
  await el('.top-actions button').click();
  await el('.clip-parts summary').click();
  assert.equal(await el('.clip-parts li').count(),2);
  assert.doesNotMatch(await el('.clip-parts').innerText(),privateData);
  assert.doesNotMatch(await el('.clip-card').innerText(),privateData);
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,window.events,history.state,location.href])),privateData);
  await fits();
  await el('.clip-parts li button').last().click();
  assert.deepEqual(await el('.clip-totals strong').allTextContents(),['4','2','2','1']);
  assert.equal(await el('.clip-parts').count(),0);
  await paste('SecretBody clipboard text');
  await el('#paste-text').waitFor();
  if (tg) await page.evaluate(()=>Telegram.WebView.receiveEvent('back_button_pressed',{}));
  else await page.keyboard.press('Escape');
  await el('#clip-add').waitFor();
  assert.equal(await el('#paste-text').count(),0);
  if (tg) await page.evaluate(()=>Telegram.WebView.receiveEvent('back_button_pressed',{}));
  else await page.goBack();
  await el('#paste-text').waitFor();
  assert.equal(await el('#paste-text').inputValue(),'');
  assert.doesNotMatch(await el('body').innerText(),privateData);
  await el('#paste-text').fill('...\n');
  await el('#paste-run').click();
  assert(await el('.clip-error').isVisible());
  await el('.paste-label button').click();
  assert(await el('#paste-run').isDisabled());
  await el('#paste-text').fill('Ann, [Dec 26, 2026 at 14:02]\nHi!\n\nBen, [Dec 26, 2026 at 14:05]\nHi!');
  await el('#paste-run').click();
  await el('.clip-intro').waitFor();
  assert.match(await el('.clip-intro p').innerText(),/2026/);
  await el('#clip-add').click();
  await el('#paste-text').fill('Ben, [Dec 26, 2026 at 14:05]\nHi!\n\nAnn, [Dec 26, 2026 at 14:06]\nDrinks?');
  await el('#paste-run').click();
  await el('.clip-warning').waitFor();
  assert.equal(await el('.clip-parts li:visible').count(),2);
  await el('.clip-parts li button').first().click();
  assert.equal(await el('.clip-warning').count(),0);
  assert.deepEqual(await el('.clip-totals strong').allTextContents(),['2','0','0','1']);
  await el('#clip-again').click();
  await el('#paste-text').fill('<img src="https://invalid.invalid" onerror="alert(1)"> Just text 👋');
  await el('#paste-run').click();
  await el('.clip-report').waitFor();
  assert.equal(await el('.clip-list bdi').count(),1);
  assert.equal(await el('img[src^="https"]').count(),0);
  await el('#clip-full').click();
  await el('#import-files').waitFor();
  assert.equal(await el('#file-mode').getAttribute('aria-pressed'),'true');
  await fits();
  assert(await el('label[for="chat-file"]').isVisible());
  if (!tg && width>760) {
    await el('#chat-folder').setInputFiles(dir);
    await el('.kpi-hero b').waitFor();
    assert.equal(await el('.kpi-hero b').innerText(),'24');
    await el('.bar .logo').click();
    await el('#chat-folder').setInputFiles(join(dir,'full'));
    await el('#picker-search').waitFor();
    assert.deepEqual(await el('.picker button span').allTextContents().then(list => list.map(parseFloat)), [23, 16]);
  }
  assert.deepEqual(problems,[]);
  await ctx.close();
  console.log('ok',locale,width,tg?'Telegram simulation':'web');
}
try {
  const demo = demoChat('ru');
  const pages = toTelegramHtmlPages({...demo,messages:demo.messages.slice(0,24)}, 10);
  for(const p of pages) await writeFile(join(dir,p.name),p.text);
  await mkdir(join(dir,'files'));
  await writeFile(join(dir,'files','messages.html'),pages[0].text);
  for (const [i,n] of [23,16].entries()) {
    const subdir = join(dir,'full','chats','chat_0'+(i+1));
    await mkdir(join(subdir,'files'),{recursive:true});
    for (const p of toTelegramHtmlPages({...demo,messages:demo.messages.slice(i*40,i*40+n)},10)) {
      await writeFile(join(subdir,p.name),p.text);
    }
    await writeFile(join(subdir,'files','messages.html'),pages[0].text);
  }
  await check('ru-RU',360,true);
  await check('en-US',320,true);
  await check('ru-RU',390,false);
  await check('en-US',1280,false);
} finally {
  await browser.close();
  const resolved = await realpath(dir);
  assert.equal(dirname(resolved),await realpath(tmpdir()));
  assert.equal(basename(resolved),basename(dir));
  await rm(resolved,{recursive:true,force:true});
}
