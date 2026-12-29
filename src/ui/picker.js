import { yearCounts } from '../core/analyze.js';
import { h, fill, icon, ICONS } from './dom.js';
import { topBar } from './landing.js';

const PAGE_SIZE = 20;
const searchKey = s => s.trim().normalize().toLowerCase().replace(/ё/g, 'е');
const symbols = {
  personal: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 21a7 6 0 0 1 14 0',
  group: 'M12 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M2 20a6.5 5.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5M18 15a5 5 0 0 1 4 5',
  channel: 'M3 9h5l11-5v16L8 15H3zM8 9v6M5 15l2 5h3l-2-5',
  saved: 'M6 4h12v17l-6-4-6 4z',
  bot: 'M4 7h16v13H4zM12 3v4M9 12v2M15 12v2M2 12v3M22 12v3',
};

// Scan the messages once per import. Paging and search only touch titles and
// counts, even when switching languages or returning from a report.
function indexChats(chats) {
  const all = [];
  const byYear = new Map();
  for (const chat of chats) {
    const title = String(chat.title || '').trim();
    const key = searchKey(title);
    const years = yearCounts(chat);
    let total = 0;
    for (const { y, n } of years) {
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push({ chat, title, key, n });
      total += n;
    }
    const span = years.length > 1 ? years[0].y + '–' + years[years.length - 1].y : years[0]?.y;
    all.push({ chat, title, key, n: total, span });
  }
  const byCount = (a, b) => b.n - a.n;
  all.sort(byCount);
  for (const rows of byYear.values()) rows.sort(byCount);
  return { all, byYear };
}

export function renderPicker(app, chats, menu, choose) {
  const { L } = app;
  const t = (ru, en) => L.lang === 'ru' ? ru : en;
  const { all, byYear } = menu.index ??= indexChats(chats);
  const years = [...byYear.keys()].sort((a, b) => b - a);
  const heading = h('h1.h2', { tabindex: '-1' }, t('Выберите чат', 'Choose a chat'));
  const search = h('input', {
    type: 'search', id: 'picker-search', placeholder: t('Поиск чата', 'Find a chat'),
    'aria-label': t('Поиск по названию', 'Search by name'),
    autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false',
    value: menu.query || '', oninput: filter,
  });
  const year = h('select', {
    id: 'picker-year', 'aria-label': t('Год переписки', 'Chat year'), onchange: filter,
  }, h('option', { value: 'all' }, t('Все годы', 'All years')),
  years.map(y => h('option', { value: String(y), selected: menu.year === y }, String(y))));
  const clear = h('button.link-btn', { id: 'picker-clear', type: 'button', onclick: () => {
    search.value = '';
    year.value = 'all';
    filter();
    search.focus();
  } }, t('Сбросить', 'Clear filters'));
  const status = h('p.sub', { id: 'picker-results', role: 'status' });
  const list = h('ul.picker', { 'aria-label': t('Чаты', 'Chats') });
  const arrow = (id, label, step) => h('button.btn', {
    id: 'picker-' + id, type: 'button', 'aria-label': label, title: label,
    onclick: () => {
      menu.page += step;
      draw();
      window.scrollTo(0, 0);
      list.querySelector('button:enabled')?.focus({ preventScroll: true });
    },
  }, icon(ICONS[id]));
  const prev = arrow('prev', t('Предыдущая страница', 'Previous page'), -1);
  const next = arrow('next', t('Следующая страница', 'Next page'), 1);
  const pages = h('div.picker-pages', prev, next);

  function row({ chat, title, n, span }) {
    const info = [L.t('platform.' + chat.platform), L.t('chatType.' + chat.type), span].filter(Boolean).join(' · ');
    return h('li', h('button', { type: 'button', disabled: !n, onclick: () => choose(chat, menu.year) },
      h('i.picker-symbol', { 'aria-hidden': 'true', dataset: { type: chat.type } }, icon(symbols[chat.type] || symbols.group)),
      h('bdi', title || t('Без названия', 'Untitled')), h('small', info),
      h('span', n ? L.count('message', n) : t('Только звонки', 'Calls only')),
      n ? icon(ICONS.next) : null));
  }

  function filter() {
    menu.query = search.value;
    menu.year = year.value === 'all' ? undefined : Number(year.value);
    menu.page = 0;
    draw();
    window.scrollTo(0, 0);
  }

  function draw() {
    const q = searchKey(search.value);
    const rows = byYear.get(menu.year) || all;
    const matches = q ? rows.filter(item => item.key.includes(q)) : rows;
    const total = matches.length;
    const start = (menu.page || 0) * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, total);
    pages.hidden = total <= PAGE_SIZE;
    prev.disabled = start === 0;
    next.disabled = end >= total;
    clear.hidden = !q && year.value === 'all';
    const range = pages.hidden ? '' : L.num(start + 1) + '–' + L.num(end) + ' ' + L.t('common.of') + ' ';
    status.textContent = total ? range + L.count('chat', total) : t('Чаты не найдены', 'No chats found');
    fill(list, matches.slice(start, end).map(row));
  }

  menu.page ??= 0;
  draw();
  const node = h('div', topBar(app, app.reset),
    h('main.wrap.picker-wrap',
      h('div.picker-heading', heading,
        h('button.link-btn', { type: 'button', id: 'picker-reset', onclick: app.reset }, t('Другой файл', 'Change file'))),
      h('div.picker-tools',
        h('div.picker-filters',
          h('label', icon('M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6'), search), year),
        h('div.picker-summary', status, clear, pages)),
      list));
  queueMicrotask(() => heading.focus({ preventScroll: true }));
  return { node };
}
