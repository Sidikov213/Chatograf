import { h, icon, ICONS } from './dom.js';
import { topBar } from './landing.js';
import { canShareFiles, reducedMotion, saveBlob, shareBlob } from './platform.js';
import { snippetCard } from '../story/snippet-card.js';
import { pasteEditor } from './paste.js';
import { MAX_FRAGMENTS } from '../core/snippet.js';
import { encodeCard } from '../gift/card-link.js';
import { giftAddress, shareLink } from './share-link.js';

// The PNG only receives a whitelist of numbers and emoji, never the collection.
export function renderSnippet(app, collection, site) {
  const stats = collection.summary();
  const multiple = stats.fragments > 1;
  const code = encodeCard(stats);
  const address = code && giftAddress('c-' + code);
  const { L } = app;
  const t = (ru, en) => L.lang === 'ru' ? ru : en;
  const img = h('img', { alt: t('Итоги по выбранным сообщениям', 'Card with excerpt totals'), hidden: true });
  const status = h('p.sub', {role:'status'});
  const filename = 'chatograph-excerpt.png';
  let png, url, disposed = false;
  async function send(share) {
    if (!png) return;
    const outcome = await (share ? shareBlob(filename, png) : saveBlob(filename, png));
    status.textContent = outcome === 'declined' ? '' : outcome === 'failed' || (app.host && !share)
      ? t('Если файл не появился, нажмите и удерживайте картинку.', 'If the file did not download, press and hold the image.')
      : t('Готово', 'Done');
  }
  const save = h('button.btn', { id:'clip-save', disabled:true, onclick:()=>send(false) }, icon(ICONS.download), t('Скачать PNG','Save PNG'));
  const share = canShareFiles() && h('button.btn.btn-hot', { id:'clip-share', disabled:true, onclick:()=>send(true) }, icon(ICONS.share), t('Поделиться','Share'));
  async function prepare() {
    try {
      await document.fonts?.ready;
      if (disposed) return;
      const { words, emoji, laughs, questions, topEmoji, fragments } = stats;
      const canvas = snippetCard(L, { words, emoji, laughs, questions, topEmoji, fragments }, site);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (disposed) return;
      if (!blob) throw Error();
      png = blob;
      img.src = url = URL.createObjectURL(blob);
      img.hidden = false;
      save.disabled = false;
      if (share) share.disabled = false;
    } catch {
      status.textContent = t('Не удалось создать картинку в этом браузере.', 'Could not create an image in this browser.');
    }
  }
  const metric = (n, label) => h('li', h('strong', L.num(n)), h('span', label));
  const list = (items, title, bars = false) => !items.length ? null : h('section.clip-list',
    h('h2', title),
    h('ol', items.map(({label,count}) => h('li', h('bdi', label),
      bars && h('div', h('i', { style: { width: L.pct(count / Math.max(1,stats.words)) } })),
      h('b', L.num(count))))));
  let editor;
  const tools = h('div.clip-tools');
  const add = h('button.btn.btn-add', {id:'clip-add', type:'button', onclick:() => edit()},
    icon(['M5 12h14', 'M12 5v14']), t('Добавить ещё','Add excerpt'));
  const jump = h('button.btn.btn-card', {type:'button', id:'clip-jump', onclick:() => {
    const heading = node.querySelector('.clip-card h2');
    heading.focus({preventScroll:true});
    heading.parentElement.scrollIntoView({block:'start',behavior:reducedMotion() ? 'auto' : 'smooth'});
  }}, t('К открытке','View card'), icon(['M12 4v16', 'M6 14l6 6 6-6']));
  const full = stats.fragments >= MAX_FRAGMENTS;
  const remove = (i) => {
    if (editor?.busy) return;
    collection.remove(i);
    app.openSnippet(collection);
  };
  const parts = multiple && h('details.clip-parts', {open:stats.overlap || full},
    h('summary', L.count('fragment', stats.fragments), icon('M6 9l6 6 6-6')),
    h('ol', collection.list().map((part,i) => {
      const counts = [L.count('word',part.words), L.count('emoji',part.emoji)];
      if (!part.words && !part.emoji) counts.splice(0, 2, L.count('questionMark',part.questions));
      return h('li',
        h('b', L.num(i+1)),
        h('div', part.range && h('strong', L.dateRange(...part.range)), h('span', counts.join(' · '))),
        h('button', {type:'button', onclick:() => remove(i),
          'aria-label': t('Убрать фрагмент ', 'Remove excerpt ') + L.num(i+1)}, icon(ICONS.close)));
    })));
  const controls = h('div.clip-controls',
    full && h('p.sub', t('Уберите один фрагмент, чтобы добавить новый.', 'Remove an excerpt to add another.')),
    h('div.clip-buttons', !full && add, jump), parts);
  tools.append(controls);
  function closeEditor() {
    if (editor?.busy) return;
    editor?.dispose();
    editor = null;
    tools.replaceChildren(controls);
    add.focus();
  }
  function edit(value = '') {
    if (full || editor) return;
    editor = pasteEditor(app, collection, closeEditor);
    tools.replaceChildren(editor.node);
    editor.set(value);
  }
  const onPaste = e => {
    if (editor || full || e.defaultPrevented) return;
    const text = e.clipboardData?.getData('text/plain');
    if (!text?.trim()) return;
    e.preventDefault();
    edit(text);
  };
  window.addEventListener('paste', onPaste);
  function back() {
    if (editor) closeEditor();
    else if (parts?.open) parts.open = false;
    else return false;
    return true;
  }
  const onKey = e => { if (e.key === 'Escape' && back()) e.preventDefault(); };
  window.addEventListener('keydown', onKey);
  const close = h('button.link-btn', {id:'clip-again',onclick:app.reset}, t('Начать заново','Start over'));
  const node = h('div', topBar(app, app.reset),
    h('main.wrap.clip-report',
      h('div.clip-intro',
        h('h1.h2', { tabindex:'-1' }, multiple ? t('Моменты чата','Chat highlights') : t('Фрагмент чата','Chat excerpt')),
        h('p.sub', stats.range ? L.count('message',stats.messages) + ' · ' + L.dateRange(...stats.range)
          : t('В итогах только выбранные сообщения.', 'Only the messages you selected are included.'))),
      h('div.clip-data',
        h('ul.clip-totals',
          metric(stats.words, L.plural('word',stats.words)), metric(stats.emoji,L.plural('emoji',stats.emoji)),
          metric(stats.laughs,L.plural('laugh',stats.laughs)),
          metric(stats.questions,L.plural('questionMark',stats.questions))),
        stats.overlap && h('p.clip-warning', {role:'status'},
          t('Время фрагментов пересекается. Часть сообщений могла попасть в итоги дважды.',
            'These time ranges overlap. Some messages may have been counted twice.')),
        tools,
        stats.partialAuthors && h('p.sub',t('В разбивке по людям учтены только фрагменты с именами.',
          'Only excerpts with names are included in the speaker breakdown.')),
        stats.words > 0 && list(stats.senders,t('Кто сколько слов написал', 'Words by speaker'),true),
        stats.participants > 5 && h('p.sub', t('Показана первая пятёрка.', 'Showing the top five.')),
        list(stats.topEmoji,t('Любимые эмодзи','Favourite emoji')),
        list(stats.topWords,t('Повторяющиеся слова','Repeated words')),
        h('div.clip-links', close, h('button.link-btn.clip-full', {id:'clip-full',onclick:app.openFull},
          t('Итоги за весь год', 'Full year in review')))),
      h('section.clip-card',
        h('h2', {tabindex:'-1'}, t('Открытка для друзей','A card for friends')),
        h('p.sub', t('На открытке только цифры и эмодзи.', 'Just totals and emoji. Names and words stay private.')),
        img, h('div.clip-actions', share, save), status,
        address && h('details.clip-link',
          h('summary',t('Поделиться ссылкой', 'Share a link')), shareLink(L, address)))));
  prepare();
  requestAnimationFrame(() => { if (!disposed) node.querySelector('h1').focus({preventScroll:true}); });
  return { node, back, dispose() {
    disposed = true;
    editor?.dispose();
    window.removeEventListener('paste', onPaste);
    window.removeEventListener('keydown', onKey);
    if (url) URL.revokeObjectURL(url);
    png = null;
  } };
}
