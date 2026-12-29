import { h, icon, ICONS } from './dom.js';
import { createSnippetCollection, MAX_PASTE, MAX_TOTAL_PASTE } from '../core/snippet.js';

// Both the first and subsequent selections use the browser's regular paste
// action. No clipboard permission or Telegram clipboard event is needed.
export function pasteEditor(app, collection = null, cancel = null) {
  const { L } = app;
  const t = (ru, en) => L.lang === 'ru' ? ru : en;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touch = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const field = h('textarea', {
    id:'paste-text', rows:3, autocomplete:'off', autocorrect:'off', autocapitalize:'off', spellcheck:'false',
    'aria-describedby':'paste-help paste-hint',
    placeholder:touch ? t('Зажмите здесь и выберите «Вставить»', 'Touch and hold here, then tap Paste')
      : t('Вставьте сообщения сюда', 'Paste messages here'),
  });
  const hint = h('p.clip-error', {id:'paste-hint', role:'alert'});
  const clear = h('button.link-btn', {type:'button', hidden:true, onclick:() => set('')}, t('Очистить','Clear'));
  const run = h('button.btn.btn-hot', {id:'paste-run', type:'button', disabled:true, onclick:submit},
    collection ? t('Обновить итоги', 'Update recap') : t('Показать итоги', 'See my recap'), icon(ICONS.next));
  const stop = cancel && h('button.link-btn', {type:'button', id:'paste-cancel', onclick:cancel}, t('Отмена', 'Cancel'));
  let busy = false;
  function update() {
    const tooBig = field.value.length > MAX_PASTE;
    clear.hidden = !field.value;
    field.readOnly = clear.disabled = busy;
    if (stop) stop.disabled = busy;
    hint.textContent = tooBig ? t('Вставьте до ', 'Paste up to ') + L.num(MAX_PASTE) + t(' знаков за раз.', ' characters at a time.') : '';
    run.disabled = busy || tooBig || !field.value.trim();
  }
  function set(value) {
    if (busy) return;
    field.value = value;
    update();
    field.focus();
  }
  async function submit() {
    if (run.disabled) return;
    busy = true;
    update();
    const batch = collection || createSnippetCollection();
    const outcome = await batch.add(field.value).catch(() => 'error');
    if (!field.isConnected) return;
    busy = false;
    if (outcome === 'ok') {
      field.value = '';
      app.openSnippet(batch);
      return;
    }
    if (outcome === 'duplicate') field.value = '';
    update();
    hint.textContent = {
      duplicate: t('Этот фрагмент уже учтён. Скопируйте другие сообщения.', 'Already counted. Copy another selection.'),
      invalid: t('Вставьте текст сообщений или эмодзи.', 'Paste some message text or emoji.'),
      limit: t('Общий лимит — ', 'Total limit is ') + L.num(MAX_TOTAL_PASTE) +
        t(' знаков. Уберите один фрагмент или вставьте меньше текста.', ' characters. Remove an excerpt or paste less text.'),
      error: t('Не удалось разобрать фрагмент. Попробуйте вставить меньше текста.', 'Could not read the excerpt. Try pasting less text.'),
    }[outcome];
  }
  field.addEventListener('input', update);
  const help = collection && app.host && touch
    ? t('Сверните мини-приложение за верхнюю панель. Скопируйте другие сообщения из того же чата, вернитесь и вставьте их.',
      'Swipe down on the Mini App header to minimise it. Copy another selection from this chat, then come back and paste it.')
    : collection ? t('Скопируйте другие сообщения из того же чата, без повторов. Вернитесь сюда и вставьте их.',
      'Copy another selection from this chat, avoiding repeats. Come back here and paste it.')
    : ios ? t('Выделите сообщения в Telegram → «Поделиться» → «Скопировать». Вернитесь сюда и вставьте текст.',
      'Select messages in Telegram → Share → Copy. Come back here and paste the text.')
      : t('Выделите сообщения в чате, нажмите «Копировать» и вставьте их сюда.',
        'Select messages in a chat, copy them and paste them here.');
  const node = h('div.import-panel', {id:'import-paste'},
    h('div.paste-label', h('label', {for:'paste-text'}, collection
      ? t('Ещё один фрагмент', 'Another excerpt') : t('Фрагмент чата','Chat excerpt')), clear),
    h('p.sub', {id:'paste-help'}, help), field, hint, run,
    stop || h('p.sub', t('Текст остаётся на устройстве.', 'Your text stays on this device.')));
  return {node, field, set, get busy() { return busy; }, dispose() { field.value = ''; }};
}
