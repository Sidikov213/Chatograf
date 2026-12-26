import { h, icon, ICONS } from './dom.js';
import { topBar } from './landing.js';
import { canShareFiles, saveBlob, shareBlob } from './platform.js';
import { snippetCard } from '../story/snippet-card.js';

// The only input here is a small summary. The PNG has no transcript, names or words.
export function renderSnippet(app, stats, site) {
  const { L } = app;
  const t = (ru, en) => L.lang === 'ru' ? ru : en;
  const img = h('img', { alt: t('Открытка с цифрами фрагмента', 'Card with excerpt totals'), hidden: true });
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
      const { words, emoji, laughs, questions, topEmoji } = stats;
      const canvas = snippetCard(L, { words, emoji, laughs, questions, topEmoji }, site);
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
  const close = h('button.btn.btn-sm', {id:'clip-again',onclick:app.reset}, icon(ICONS.back), t('Другой фрагмент','Try another excerpt'));
  const node = h('div', topBar(app, app.reset),
    h('main.wrap.clip-report',
      h('div.clip-intro', close, h('h1.h2', { tabindex:'-1' }, t('Фрагмент чата','Chat excerpt')),
        h('p.sub', stats.range ? L.count('message',stats.messages) + ' · ' + L.dateRange(...stats.range)
          : stats.participants ? t('Имена скопировались без дат. Учитываем только выделенный текст.', 'Names were copied without dates. Totals cover the selected text only.')
          : t('Нет подписей участников. Посчитали только то, что есть в тексте.', 'No speaker names found. These totals cover just the pasted text.'))),
      h('div.clip-data',
        h('ul.clip-totals',
          metric(stats.words, L.plural('word',stats.words)), metric(stats.emoji,L.plural('emoji',stats.emoji)),
          metric(stats.laughs,L.plural('laugh',stats.laughs)),
          metric(stats.questions,L.plural('questionMark',stats.questions))),
        stats.words > 0 && list(stats.senders,t('Кто сколько слов написал', 'Words by speaker'),true),
        stats.participants > 5 && h('p.sub', t('Показана первая пятёрка.', 'Showing the top five.')),
        list(stats.topEmoji,t('Любимые эмодзи','Favourite emoji')),
        list(stats.topWords,t('Повторяющиеся слова','Repeated words')),
        h('button.link-btn.clip-full', {id:'clip-full',onclick:app.openFull},
          t('Как собрать итоги за весь год?', 'How do I get a full year in review?'))),
      h('section.clip-card',
        h('h2', t('Открытка для друзей','A card for friends')),
        h('p.sub', t('На открытке только цифры и эмодзи.', 'Just totals and emoji. Names and words stay private.')),
        img, h('div.clip-actions', share, save), status)));
  prepare();
  requestAnimationFrame(() => { if (!disposed) node.querySelector('h1').focus({preventScroll:true}); });
  return { node, dispose() {
    disposed = true;
    if (url) URL.revokeObjectURL(url);
    png = null;
  } };
}
