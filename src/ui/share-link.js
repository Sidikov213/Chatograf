import { h, icon, ICONS } from './dom.js';
import { STANDALONE } from './platform.js';
import { giftQr } from '../gift/qr.js';

// Only a site set by the build or the current static deployment can be the
// destination. Never reuse Telegram launch parameters or a sender's query.
export function giftAddress(fragment) {
  if (!STANDALONE || !fragment) return null;
  try {
    const root = typeof __SITE__ === 'string' && __SITE__
      ? new URL('https://' + __SITE__.replace(/\/+$/, '') + '/')
      : new URL('./', location.href);
    if (root.protocol !== 'https:' || root.username || root.password || root.search || root.hash) return null;
    root.pathname = root.pathname.replace(/\/(?:telegram|year)\/$/, '/');
    return new URL('gift/#' + fragment, root).href;
  } catch { return null; }
}

export function shareLink(L, url, card = false) {
  const t = (ru, en) => L.lang === 'ru' ? ru : en;
  const status = h('p.gift-status', {role:'status'});
  const manual = h('input.link-manual', {readOnly:true, hidden:true, type:'text', autocomplete:'off',
    'aria-label':t('Ссылка для копирования','Link to copy'), onfocus:e => e.target.select()});
  const fallback = () => {
    status.textContent = t('Выделите ссылку и скопируйте вручную.', 'Select the link and copy it manually.');
    manual.value = url;
    manual.hidden = false;
    manual.focus();
    manual.select();
  };
  const copy = h('button.btn.btn-hot', {type:'button', id:'gift-copy', onclick:async () => {
    try {
      await navigator.clipboard.writeText(url);
      manual.hidden = true;
      status.textContent = t('Ссылка скопирована', 'Link copied');
    } catch { fallback(); }
  }}, icon(['M9 9h11v12H9z','M5 15H3V3h11v2']), t('Копировать ссылку', 'Copy link'));
  const send = typeof navigator.share === 'function' && h('button.btn', {type:'button', id:'gift-send-link', onclick:async () => {
    status.textContent = '';
    try { await navigator.share({url}); }
    catch (err) { if (err?.name !== 'AbortError') fallback(); }
  }}, icon(ICONS.share), t('Отправить','Share'));
  const qr = h('details.gift-qr',
    h('summary',t('Открыть на телефоне по QR-коду','Open on a phone with a QR code')));
  qr.addEventListener('toggle', () => {
    if (!qr.open || qr.children.length > 1) return;
    try {
      const mark = giftQr(url);
      mark.setAttribute('aria-hidden','true');
      qr.append(mark);
    } catch {
      qr.append(h('p.gift-status',t('QR-код недоступен. Скопируйте ссылку.', 'QR unavailable. Copy the link instead.')));
    }
  });
  return h('div.gift-link-tools',
    h('p.gift-tip',card ? t('По ссылке откроется эта открытка с цифрами и эмодзи.',
      'The link opens this card with totals and emoji.') :
      t('По ссылке откроются шесть экранов с итогами. Имена, название чата и сообщения в неё не входят.',
        'The link opens all six pages. Names, the chat title and messages are left out.')),
    h('p.gift-data',t('Цифры видны каждому, у кого есть ссылка. Отозвать её нельзя.',
      'Anyone with the link can see these stats. The link cannot be revoked.')),
    h('div.gift-buttons', copy, send), manual, status, qr);
}
