// Run after npm run build. This test never talks to Telegram or loads a real export.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';

const root = new URL('../dist/', import.meta.url);
const browser = await chromium.launch({executablePath:process.env.CHATOGRAPH_CHROME || undefined});
const server = await serve(fileURLToPath(root), 0);
const url = 'http://127.0.0.1:' + server.address().port + '/telegram/';
const fail = [];
const data = {
  name:'PrivateTitle937', type:'personal_chat', id:738301,
  messages:Array.from({length:699}, (_,i) => ({
    id:10000+i, type:'message',
    date:new Date(i<400 ? Date.UTC(2025,5,1,14,i) : i===698 ? Date.UTC(2026,11,31,23,59,59) : Date.UTC(2026,11,12,16,i-400)).toISOString().slice(0,19),
    from:i%2 ? 'FirstPerson937' : 'SecondPerson937', from_id:'user937' + (i%2+1),
    text:'PrivateText937 https://secret.invalid/x'
  }))
};
const privateFields = /PrivateTitle937|FirstPerson937|SecondPerson937|PrivateText937|secret\.invalid|user937|MockLaunch937/i;
async function save(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#gift-save').click()]);
  return {bytes:await readFile(await download.path()),name:download.suggestedFilename()};
}
async function check({tg, lang, width, height}) {
  const ctx=await browser.newContext({locale:lang,viewport:{width,height},reducedMotion:'reduce',acceptDownloads:true});
  const page=await ctx.newPage();
  page.setDefaultTimeout(7500);
  const external = [];
  page.on('request',req=>{
    if (!req.url().startsWith('http://127.0.0.1:') && /^https?:/.test(req.url())) external.push(req.url());
  });
  page.on('pageerror',err=>fail.push(String(err)));
  page.on('console',msg=>{if(msg.type()==='error')fail.push(msg.text())});
  if(tg) await page.addInitScript(()=>{
    window.events=[];
    window.TelegramWebviewProxy={postEvent:(name,data)=>window.events.push([name,JSON.parse(data)])};
  });
  const send = (name, payload) => page.evaluate(([k,v])=>Telegram.WebView.receiveEvent(k,v),[name,payload]);
  const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.goto(tg ? url+'#tgWebAppVersion=9.0&tgWebAppPlatform=tdesktop&tgWebAppData=MockLaunch937' : new URL('index.html',root).href);
  await ctx.setOffline(true);
  await page.locator('.hero h1').waitFor();
  if(tg){
    assert.equal(new URL(page.url()).hash,'');
    assert(await page.evaluate(()=>events.some(([k])=>k==='web_app_ready') && events.some(([k])=>k==='web_app_expand')));
    await send('safe_area_changed',{top:12,bottom:9,left:0,right:0});
    await send('content_safe_area_changed',{top:11,bottom:5,left:0,right:0});
    await send('theme_changed',{theme_params:{bg_color:'#101010'}});
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).paddingTop),'23px');
  }
  await noOverflow();
  await page.locator('#chat-file').setInputFiles({name:'result.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await page.locator('#gift-open').waitFor();
  assert.equal(await page.locator('#period').inputValue(),'2026');
  for(const [year,n] of [['2025','400'],['all','699'],['2026','299']]){
    if(year==='2026') await page.locator('#recap-year').click();
    else await page.locator('#period').selectOption(year);
    assert.equal(await page.locator('.kpi-hero b').innerText(),n);
  }
  await noOverflow();
  await page.locator('#gift-open').click();
  await page.locator('#gift-html').click();
  const preview=page.locator('.gift-dialog iframe');
  await preview.waitFor();
  await page.waitForFunction(()=>document.querySelector('.gift-dialog iframe')?.contentDocument?.querySelector('#cover'));
  assert.equal(await preview.evaluate(f=>f.contentDocument.querySelectorAll('section').length),6);
  assert.equal(await preview.evaluate(f=>f.contentDocument.querySelector('.big').textContent),'299');
  assert.equal(await preview.evaluate(f=>f.contentDocument.documentElement.scrollWidth<=f.clientWidth),true);
  assert.equal(await page.locator('.gift-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  const count=await page.evaluate(()=>history.length);
  const sample=await save(page);
  assert.equal(sample.name,'chatograph-2026.html');
  const text=sample.bytes.toString();
  assert.doesNotMatch(text,privateFields);
  assert.doesNotMatch(text,/<script\b|<form\b|<iframe\b/i);
  assert.match(text,/data:font\/woff2/);
  assert.equal(text,await preview.getAttribute('srcdoc'));
  for(const id of ['cover','mix']){
    await preview.evaluate((f,id)=>f.contentDocument.getElementById(id).querySelector('.next').click(),id);
  }
  await page.waitForFunction(()=>document.querySelector('.gift-dialog iframe').contentDocument.documentElement.scrollTop>0);
  await page.locator('#gift-names').check();
  const named=(await save(page)).bytes.toString();
  assert.match(named,/PrivateTitle937/);
  assert.match(named,/FirstPerson937/);
  assert.doesNotMatch(named,/secret\.invalid|PrivateText937|user937|MockLaunch937/);
  await page.locator('#gift-names').uncheck();
  await page.locator('#gift-png').click();
  await page.locator('.gift-preview img').waitFor();
  const png=await save(page);
  assert.equal(png.name,'chatograph-2026.png');
  assert.equal(png.bytes.readUInt32BE(16),1080);
  assert.equal(png.bytes.readUInt32BE(20),1920);
  assert.equal(await page.evaluate(()=>history.length),count);
  if(tg) await send('back_button_pressed');
  else await page.locator('#gift-close').click();
  await page.waitForURL(/#chat$/);
  await page.locator('.gift-dialog').waitFor({state:'detached'});
  await page.locator('#anon').check();
  await page.locator('#gift-open').click();
  await page.locator('#gift-html').click();
  await preview.waitFor();
  assert.equal(await page.locator('#gift-names').count(),0);
  assert.doesNotMatch((await save(page)).bytes.toString(),privateFields);
  await page.keyboard.press('Escape');
  await page.waitForURL(/#chat$/);
  if(tg) {
    await send('back_button_pressed');
    await page.locator('.hero').waitFor();
    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify([events,sessionStorage,localStorage,location.href])),privateFields);
    assert.equal(await page.evaluate(()=>events.filter(([k])=>k==='web_app_setup_back_button').at(-1)[1].is_visible),false);
  } else {
    await page.locator('header .logo').click();
  }
  await page.locator('.gift-sample').click();
  await preview.waitFor();
  await page.locator('#gift-close').click();
  await page.waitForURL(/#chat$/);
  assert.deepEqual(external,[]);
  await ctx.close();
  console.log('ok',tg?'Telegram bridge simulation':'file://',lang,width);
}
try {
  for(const config of [
    {tg:true,lang:'ru-RU',width:390,height:844},
    {tg:true,lang:'en-US',width:320,height:680},
    {tg:false,lang:'ru-RU',width:1280,height:840},
    {tg:false,lang:'en-US',width:360,height:740}
  ]) await check(config);
  assert.deepEqual(fail,[]);
} finally {
  await browser.close();
  server.close();
}
