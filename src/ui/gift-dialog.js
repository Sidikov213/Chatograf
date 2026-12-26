import { h, icon, ICONS } from './dom.js';
import { canShareFiles, saveBlob, shareBlob } from './platform.js';
import { giftHtml } from '../gift/html.js';
import { buildSlides } from '../story/slides.js';
import { slidePng } from '../story/export.js';

// Use only the bundled font faces. Never copy page styles or a chat into the saved file.
function portableFonts() {
  const sheet = document.querySelector('style[data-chatograph]')?.sheet;
  if (!sheet) return '';
  const fonts = ['/* ' + __FONT_LICENSES__ + ' */'];
  for (const rule of sheet.cssRules) {
    if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
    const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
    if (['Unbounded', 'Onest'].includes(family) && rule.style.getPropertyValue('src').includes('data:font/')) fonts.push(rule.cssText);
  }
  return fonts.join('\n');
}

export function giftDialog({ L, stats, year, chat, hideNames, site, inTelegram, onClose }) {
  const t = (ru, en) => L.lang === 'ru' ? ru : en;
  const stem = 'chatograph-' + (year || 'all');
  const fonts = portableFonts();
  const opener = document.activeElement;
  let frame = h('iframe');
  const image = h('img', { alt: t('Итоговая карточка', 'Summary card'), hidden: true });
  const status = h('p.gift-status', { role: 'status' });
  const btn = (id, label, action, css = '') => h('button' + css, { type: 'button', id, onclick: action }, label);
  const close = btn('gift-close', icon(ICONS.close), onClose, '.btn');
  close.setAttribute('aria-label', L.t('common.close'));
  const check = h('input', { type: 'checkbox', id: 'gift-names', onchange: rebuild });
  const consent = h('span');
  const opts = hideNames
    ? h('p.gift-notice', t('Имена и название скрыты в настройках чата.', 'Your dashboard keeps names and the title hidden.'))
    : h('label.gift-opt', check, consent);
  const htmlTab = btn('gift-html', t('6 экранов · HTML', '6 pages · HTML'), () => select('html'));
  const pngTab = btn('gift-png', t('Карточка · PNG', 'Card · PNG'), () => select('png'));
  const download = btn('gift-save', '', () => deliver(false), '.btn.btn-hot');
  const share = btn('gift-share', [icon(ICONS.share), t('Поделиться', 'Share')], () => deliver(true), '.btn');
  const tip = h('p.gift-tip');
  const dialog = h('dialog.gift-dialog', { 'aria-labelledby': 'gift-heading' },
    h('div.gift-grid',
      h('div.gift-preview', frame, image),
      h('div.gift-options',
        h('div.gift-heading', h('h2', { id: 'gift-heading' }, t('Итоги для друга', 'Recap for a friend')), close),
        h('div.gift-switch', { role: 'group', 'aria-label': t('Формат', 'Format') }, htmlTab, pngTab),
        tip, opts,
        h('p.gift-data', t('В файле только статистика. Без сообщений, цитат и ссылок из переписки.', 'Only stats. No messages, quotes or links from the chat.')),
        h('div.gift-buttons', download, share), status
      )
    )
  );
  let mode = 'html', html, png, version = 0, imageUrl;
  function refreshActions() {
    download.disabled = mode === 'png' && !png;
    download.replaceChildren(icon(ICONS.download), t('Скачать ', 'Save ') + mode.toUpperCase());
    const blob = mode === 'html' ? html : png;
    share.hidden = true;
    if (blob && canShareFiles()) {
      try {
        share.hidden = !navigator.canShare({files:[new File([blob], stem + '.' + mode, {type:blob.type})]});
      } catch { /* a WebView may not support this file type */ }
    }
  }
  async function deliver(sharing) {
    const blob = mode === 'html' ? html : png;
    if (!blob) return;
    const generation = version, format = mode;
    const file = stem + '.' + mode;
    const result = await (sharing ? shareBlob(file, blob) : saveBlob(file, blob));
    if (generation !== version || format !== mode) return;
    status.textContent = result === 'failed' ? t('Не удалось сохранить. Попробуйте другой формат или браузер.', 'Could not save. Try another format or browser.')
      : result === 'declined' ? '' : sharing ? t('Готово', 'Done')
      : inTelegram ? t('Если загрузка не началась, откройте PNG и удерживайте картинку.', 'If the download did not start, open PNG and press and hold the image.')
      : t('Файл подготовлен. Проверьте загрузки.', 'File ready. Check your downloads.');
  }
  function select(next) {
    mode = next;
    consent.textContent = mode === 'html' ? t('Добавить имена и название чата', 'Include names and the chat title')
      : t('Добавить название чата', 'Include the chat title');
    status.textContent = '';
    frame.hidden = mode !== 'html';
    image.hidden = mode !== 'png' || !imageUrl;
    htmlTab.setAttribute('aria-pressed', String(mode === 'html'));
    pngTab.setAttribute('aria-pressed', String(mode === 'png'));
    tip.textContent = mode === 'html'
      ? t('Отправьте файл как документ. Друг сможет открыть его в браузере без интернета.', 'Send the file as a document. It opens offline in a browser.')
      : t('Одна вертикальная карточка для чата или сторис. Размер 1080 × 1920.', 'A single 1080 × 1920 card for messages or stories.');
    refreshActions();
    if (mode === 'png' && !png) makeImage();
  }
  async function makeImage() {
    const generation = ++version;
    try {
      await document.fonts?.ready;
      if (generation !== version) return;
      const title = check.checked ? chat.title : L.t('common.anonTitle');
      const slides = buildSlides(stats, { L, title, nameOf: () => '', site });
      const blob = await slidePng(slides.find(s => s.id === 'summary'));
      if (generation !== version) return;
      png = blob;
      image.src = imageUrl = URL.createObjectURL(blob);
      image.hidden = mode !== 'png';
      refreshActions();
    } catch {
      if (generation === version && mode === 'png') status.textContent = t('Не удалось собрать PNG. Попробуйте HTML.', 'PNG unavailable. Try HTML.');
    }
  }
  function release() {
    version++;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = png = html = null;
  }
  function rebuild() {
    release();
    const names = check.checked ? idx => chat.participants[idx].name : null;
    const doc = giftHtml({stats, L, year, names, title: names ? chat.title : null, fonts});
    html = new Blob([doc], {type:'text/html'});
    // Keep fragment navigation in the downloaded file. In the preview, scrolling
    // instead of following a fragment leaves the host Back button in control.
    // Scripts, popups, forms and parent navigation remain disabled.
    const preview = h('iframe', {
      title: t('Предпросмотр HTML', 'HTML preview'), sandbox: 'allow-same-origin',
      referrerpolicy: 'no-referrer', srcdoc: doc,
    });
    preview.addEventListener('load', () => {
      const inner = preview.contentDocument;
      if (!inner) return;
      inner.addEventListener('click', event => {
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        event.preventDefault();
        const section = inner.getElementById(link.hash.slice(1));
        if (section) {
          section.focus({preventScroll:true});
          inner.defaultView.scrollTo({top:section.offsetTop});
        }
      });
      inner.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      });
    });
    frame.replaceWith(preview);
    frame = preview;
    image.removeAttribute('src');
    select(mode);
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); onClose(); });
  dialog.addEventListener('click', e => { if (e.target === dialog) onClose(); });
  const overflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  document.body.append(dialog);
  rebuild();
  dialog.showModal();
  close.focus({preventScroll:true});
  return {
    destroy() {
      dialog.close();
      dialog.remove();
      release();
      document.documentElement.style.overflow = overflow;
      opener?.focus({preventScroll:true});
    }
  };
}
