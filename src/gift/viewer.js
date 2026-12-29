// Standalone receiver. No importer, account client, Telegram bridge or storage.
import { makeI18n, detectLang } from '../i18n/index.js';
import { h, icon, ICONS, logoSvg } from '../ui/dom.js';
import { saveBlob, siteLabel } from '../ui/platform.js';
import { giftFrame, portableFonts } from '../ui/gift-frame.js';
import { snippetCard } from '../story/snippet-card.js';
import { giftHtml } from './html.js';
import { decodeGift } from './link.js';
import { decodeCard } from './card-link.js';

const root = document.getElementById('app');
const fonts = portableFonts();
let lang = detectLang(navigator.languages || [navigator.language]);
let imageUrl;
let generation = 0;

function render() {
  const id = ++generation;
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = null;
  const L = makeI18n(lang);
  const t = (ru, en) => lang === 'ru' ? ru : en;
  document.documentElement.lang = lang;
  document.title = t('Наш чат · Чатограф', 'Our chat · Chatograph');
  const hash = location.hash;
  const gift = hash.startsWith('#r-') && decodeGift(hash.slice(3));
  const card = hash.startsWith('#c-') && decodeCard(hash.slice(3));
  const status = h('p.reader-notice', {role:'status'});
  const toggle = h('button.btn.btn-sm', {type:'button', 'aria-label':L.t('common.lang'), onclick:() => {
    lang = lang === 'ru' ? 'en' : 'ru';
    render();
  }}, L.t('common.langCode'));
  let blob;
  const save = h('button.btn.btn-sm', {type:'button', id:'receive-save', disabled:true, onclick:async () => {
    if (!blob) return;
    const result = await saveBlob(gift ? 'chatograph-' + (gift.year || 'all') + '.html' : 'chatograph.png', blob);
    if (result === 'failed') status.textContent = t('Не удалось сохранить. Откройте ссылку в браузере.',
      'Could not save. Open this link in a browser.');
  }}, icon(ICONS.download), gift ? 'HTML' : 'PNG');
  save.setAttribute('aria-label', t('Скачать ', 'Download ') + (gift ? 'HTML' : 'PNG'));
  const home = h('a.reader-home', {href:location.protocol === 'file:' ? '../index.html' : '../',rel:'noreferrer'}, logoSvg(), t('Сделать свои', 'Make my own'));
  const header = h('header.reader-actions', home, (gift || card) && save, toggle);
  let content;
  if (gift) {
    const doc = giftHtml({...gift, L, fonts});
    content = giftFrame(doc, t('Итоги чата', 'Chat recap'));
    blob = new Blob([doc], {type:'text/html'});
    save.disabled = false;
  } else if (card) {
    const desc = [['word',card.words],['emoji',card.emoji],['laugh',card.laughs],['questionMark',card.questions]]
      .map(([unit,n]) => L.count(unit,n)).join(' · ');
    const img = h('img', {alt:desc, hidden:true});
    content = h('main.reader-card',img);
    const prepare = async () => {
      await document.fonts?.ready;
      if (id !== generation) return;
      const domain = siteLabel().replace(/\/gift$/, '');
      const canvas = snippetCard(L, card, domain);
      const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (id !== generation) return;
      if (!png) throw Error();
      blob = png;
      img.src = imageUrl = URL.createObjectURL(blob);
      img.hidden = false;
      save.disabled = false;
    };
    prepare().catch(() => { status.textContent = desc; });
  } else {
    content = h('main.reader-error',
      h('h1.h2', t('Подарок не открылся', 'Could not open this gift')),
      h('p',t('Попросите отправителя скопировать ссылку целиком, включая часть после #.',
        'Ask the sender for the full link, including the part after #.')));
  }
  root.replaceChildren(header, status, content);
}

render();
window.addEventListener('hashchange', render);
