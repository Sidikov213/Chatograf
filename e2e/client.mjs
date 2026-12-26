// Public preview, Mini App handoff and private client isolation. Synthetic data only.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';
const web=new URL('../dist/',import.meta.url);
const personal=new URL('../private-web/Chatograf-Year.html',import.meta.url);
const server=await serve(fileURLToPath(web),0);
const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({executablePath:process.env.CHATOGRAPH_CHROME||undefined});
const issues=[];
async function open(width,locale) {
  const page=await browser.newPage({locale,viewport:{width,height:800},reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600});
  page.setDefaultTimeout(7500);
  page.on('pageerror',err=>issues.push(err.name));
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,100));});
  return page;
}
const fits=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const neverStored=async page=>assert.deepEqual(await page.evaluate(async()=>[
  Object.keys(localStorage),Object.keys(sessionStorage),(await indexedDB.databases()).length
]),[[],[],0]);

try {
  for(const name of ['index.html','artifact.html','telegram/index.html','year/index.html']){
    const html=await readFile(new URL(name,web),'utf8');
    assert.match(html,/connect-src 'none'/);
    assert(!/web\.telegram\.org\/apiws|auth\.sendCode|mtcute\.wasm|API hash|auth\.signIn/.test(html),name);
  }
  console.log('ok public releases have no account login module or network access');
  for(const [width,locale] of [[320,'ru-RU'],[390,'en-US'],[1280,'ru-RU']]) {
    const page=await open(width,locale);
    const el=s=>page.locator(s);
    await page.goto(url+'year/');
    await el('#year-demo').waitFor();
    await page.context().setOffline(true);
    await fits(page);
    await el('#year-demo').click();
    await el('.year-peer').first().waitFor();
    assert.equal(await el('.year-peer').count(),4);
    assert(await el('#year-read').isDisabled());
    await el('#year-search').fill(locale==='ru-RU'?'аня':'emma');
    assert.equal(await el('.year-peer').count(),1);
    await el('.year-peer').click();
    await el('#year-picker').selectOption('2024');
    await fits(page);
    await el('#year-read').click();
    await el('.kpi-hero b').waitFor();
    assert.equal(await el('#period').inputValue(),'2024');
    assert.equal(await el('.bar-title h1').innerText(),locale==='ru-RU'?'Аня':'Emma');
    await el('#gift-open').click();
    await el('.gift-dialog iframe').waitFor();
    await page.keyboard.press('Escape');
    await el('.gift-dialog').waitFor({state:'detached'});
    await fits(page);
    await neverStored(page);
    await page.context().close();
    console.log('ok choose chat, year, recap and gift',locale,width);
  }
  for(const param of ['year_preview','random']) {
    const page=await open(360,'ru-RU');
    await page.addInitScript(()=>{window.events=[];window.TelegramWebviewProxy={postEvent:(k,d)=>window.events.push([k,JSON.parse(d)])};});
    await page.goto(url+'telegram/#tgWebAppVersion=9.0&tgWebAppData=PrivateMock&tgWebAppStartParam='+param);
    await page.locator('#paste-mode').waitFor();
    assert.equal(await page.locator('#year-preview').count(),param==='year_preview'?1:0);
    if(param==='year_preview'){
      if(url.startsWith('https:')){
        await page.locator('#year-preview').click();
        const events=await page.evaluate(()=>window.events);
        assert.deepEqual(events.filter(([k])=>k==='web_app_open_link'),[['web_app_open_link',{url:url+'year/'}]]);
        assert.doesNotMatch(JSON.stringify(events),/PrivateMock/);
      }else{
        const [opened]=await Promise.all([page.waitForEvent('popup'),page.locator('#year-preview').click()]);
        await opened.locator('#year-demo').waitFor();
        assert.equal(opened.url(),url+'year/');
      }
    }
    await page.context().close();
  }
  console.log('ok explicit Mini App preview handoff, no Telegram data in URL');
  if(!process.argv[2]) {
    const page=await open(360,'ru-RU');
    const el=s=>page.locator(s);
    // Intercept the only possible transport before the real SDK loads.
    // No HTTP requests, no live WebSocket, no Telegram authorization.
    await page.context().setOffline(true);
    const sockets=[];
    await page.routeWebSocket(/.*/,socket=>{sockets.push(socket.url());});
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{value:true}));
    await page.goto(personal.href);
    await el('.year-consent').waitFor();
    await fits(page);
    assert(await el('.btn-hot').isDisabled());
    await el('.year-consent input').check();
    await el('.btn-hot').click();
    await el('.year-field input').first().fill('12345678');
    await el('.year-field input').last().fill('0'.repeat(32));
    await el('.btn-hot').click();
    await el('.year-field input').fill('+19999999999');
    await el('.btn-hot').click();
    for(let i=0;i<100&&!sockets.length;i++)await page.waitForTimeout(40);
    assert(sockets.length);
    for(const endpoint of sockets)assert.match(endpoint,/^wss:\/\/(pluto|venus|aurora|vesta|flora)\.web\.telegram\.org\/apiws$/);
    assert.equal(await el('input').count(),0);
    await neverStored(page);
    await el('.year-end').click();
    await page.context().close();
    console.log('ok private bundle starts WASM, reaches mock WebSocket without persistent storage');
    const rejected=await open(360,'ru-RU');
    await rejected.route('https://untrusted.invalid/',async route=>route.fulfill({contentType:'text/html',body:await readFile(personal)}));
    await rejected.goto('https://untrusted.invalid/');
    assert.equal(await rejected.locator('input,button').count(),0);
    await rejected.context().close();
    console.log('ok personal build refuses a public web origin');

    // End-to-end session lifecycle, using an in-process fake without login fields.
    const simulation=await build({stdin:{resolveDir:fileURLToPath(new URL('../',import.meta.url)),contents:
      "import {startClient} from './src/client/screen.js';"+
      "import {sampleDialogs} from './src/client/sample.js';"+
      "startClient(async ctx=>{const ctrl=new AbortController();"+
      "ctx.attach({signal:ctrl.signal,close:async()=>{ctrl.abort();window.closedCount=(window.closedCount||0)+1;return window.signout;}});"+
      "const data=sampleDialogs('ru',ctrl.signal);let first=true;"+
      "return {more:data.more,read:async(...a)=>{if(first){first=false;return {messages:[]}}return data.read(...a);}};});"},
      write:false,bundle:true,format:'iife',define:{__SITE__:'""',__STANDALONE__:'true',__REPO__:'""',__FONT_LICENSES__:'""'}});
    for(const signout of [true,false]){
      const p=await open(390,'ru-RU');
      await p.route('http://127.0.0.1:7777/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><div id="app"></div>'}));
      await p.goto('http://127.0.0.1:7777/');
      await p.context().setOffline(true);
      await p.evaluate(ok=>window.signout=ok,signout);
      await p.addScriptTag({content:simulation.outputFiles[0].text});
      await p.locator('.year-consent input').check();
      await p.locator('.btn-hot').click();
      for(let i=0;i<2;i++){
        await p.locator('.year-peer').first().click();
        await p.locator('#year-read').click();
      }
      await p.locator(signout?'.kpi-hero b':'[role=alert]').waitFor();
      assert.equal(await p.evaluate(()=>window.closedCount),1);
      if(!signout)assert.equal(await p.locator('.kpi-hero b').count(),0);
      await p.context().close();
    }
    console.log('ok empty year, sign-out confirmed or failed, no premature report');
  }
  assert.deepEqual(issues,[]);
} finally {
  await browser.close();
  server.close();
}
