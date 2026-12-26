// The first screen: what this is, where to drop the file, and a live example.

import { h, fill, icon, ICONS, logoSvg } from './dom.js';
import { renderSlide, FINAL } from '../story/slides.js';
import { STANDALONE, REPO, reducedMotion, siteLabel } from './platform.js';
import { coverArt } from '../gift/art.js';
import { analyzeSnippet, MAX_PASTE } from '../core/snippet.js';

/** Logo, language switch and (when configured) a link to the source. */
export function topBar(app, onHome) {
  const L = app.L;
  return h(
    'header.top.wrap',
    h('button.logo', { type: 'button', onclick: onHome || (() => window.scrollTo({ top: 0 })) }, logoSvg(), L.dict.brand),
    h(
      'div.top-actions',
      REPO ? h('a.btn.btn-ghost.btn-sm.top-source', { href: REPO, target: '_blank', rel: 'noopener' }, L.t('common.source')) : null,
      h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => app.setLang(app.lang === 'ru' ? 'en' : 'ru'), 'aria-label': L.t('common.lang'), title: L.t('common.lang') }, L.t('common.langCode'))
    )
  );
}

const STRIPES = ['#2b2be8', '#ff5a36', '#12c29b', '#ffd43a'];

// Folders that hold media in an export: never worth walking into.
const SKIP_DIRS = /^(photos|video_files|voice_messages|round_video_messages|stickers|files|images|css|js|profile_pictures|stories|__MACOSX)$/i;
const CHAT_FILE = /^(result\.json|messages\d*\.html|message_\d+\.json|[^/]*\.txt|[^/]*\.zip)$/i;

/**
 * Files from a drop. People drag the whole export folder ("ChatExport_2026-11-29"),
 * so folders are walked for the chat files inside. The entries must be taken
 * synchronously, while the drop event is still alive; reading them can wait.
 */
export function dropReader(dataTransfer) {
  const plain = [...(dataTransfer.files || [])];
  const entries = [...(dataTransfer.items || [])].map((it) => (it.kind === 'file' && typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null));
  if (!entries.some((e) => e && e.isDirectory)) return () => Promise.resolve(plain);
  return async () => {
    const out = [];
    const walk = async (entry, depth) => {
      if (out.length >= 500) return;
      if (entry.isFile) {
        if (CHAT_FILE.test(entry.name)) out.push(await new Promise((resolve, reject) => entry.file(resolve, reject)));
        return;
      }
      if (!entry.isDirectory || depth > 5 || SKIP_DIRS.test(entry.name)) return;
      const reader = entry.createReader();
      for (;;) {
        const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
        if (!batch.length) break;
        for (const child of batch) await walk(child, depth + 1);
      }
    };
    for (const entry of entries) if (entry) await walk(entry, 0).catch(() => {});
    return out.length ? out : plain;
  };
}

export function renderLanding(app) {
  const L = app.L;
  const T = L.t;
  const text = (ru, en) => L.lang === 'ru' ? ru : en;
  const disposers = [];

  // ---- drop zone ---------------------------------------------------------------
  const input = h('input.sr-only', { type: 'file', id: 'chat-file', multiple: true });
  input.addEventListener('change', () => {
    if (input.files && input.files.length) app.loadFiles([...input.files]);
    input.value = '';
  });
  const phoneLayout = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const fileTitle = phoneLayout
    ? text('Выберите сохранённый экспорт', 'Choose a saved export')
    : text('Перетащите файл или папку чата', 'Drop a chat file or folder here');
  const dropTitle = h('div.drop-title', fileTitle);
  const folder = h('input.sr-only', {type:'file', id:'chat-folder', webkitdirectory:true, multiple:true});
  folder.addEventListener('change', () => {
    const files = [...folder.files].filter(file => /^(?:result\.json|messages\d*\.html)$/i.test(file.name)
      && file.webkitRelativePath.split('/').length === 2);
    folder.value = '';
    if (files.length) app.loadFiles(files);
    else folderHint.textContent = text('В этой папке нет result.json или messages.html. Выберите папку экспорта одного чата.', 'No result.json or messages.html found. Choose the export folder for a single chat.');
  });
  const folderHint = h('p.sub', {role:'status'});
  const help = () => howSection.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  const filesPanel = h('div.import-panel', {id:'import-files'},
    dropTitle,
    h('div.drop-actions', input, h('label.btn.btn-hot', { for: 'chat-file' }, icon(ICONS.upload), T('landing.dropButton')),
      !phoneLayout && 'webkitdirectory' in folder && [folder, h('label.btn', {for:'chat-folder'}, text('Папка Telegram', 'Telegram folder'))]),
    folderHint,
    h('div.drop-formats', T('landing.dropFormats')),
    h('button.link-btn.drop-how', {type:'button', onclick:help}, T('landing.howLink')),
    h('p.sub', phoneLayout ? text('В Telegram экспорт доступен на компьютере. Откройте Чатограф там же, чтобы не переносить файлы на телефон.',
      'Telegram exports are available on desktop. Open Chatograph there to skip transferring the files.')
      : text('В Telegram Desktop откройте чат → ⋮ → «Экспорт истории чата». Отключите медиа. Подойдут HTML и JSON.',
        'In Telegram Desktop open your chat → ⋮ → Export chat history. Deselect media. HTML and JSON both work.')));

  const field = h('textarea', {
    id:'paste-text', rows:3, autocomplete:'off', autocorrect:'off', autocapitalize:'off', spellcheck:'false',
    'aria-label': text('Сообщения из чата','Messages from a chat'),
    placeholder: phoneLayout ? text('Зажмите здесь и выберите «Вставить»', 'Touch and hold here, then tap Paste') : text('Вставьте сообщения сюда', 'Paste messages here'),
  });
  const hint = h('p.clip-error', {role:'alert'});
  const clear = h('button.link-btn', {type:'button', hidden:true, onclick:()=>{field.value=''; update(); field.focus();}}, text('Очистить','Clear'));
  const run = h('button.btn.btn-hot', {id:'paste-run', type:'button', disabled:true, onclick:()=>{
    const result = analyzeSnippet(field.value);
    if (!result) {
      hint.textContent = text('Вставьте текст сообщений или эмодзи.', 'Paste some message text or emoji.');
      return;
    }
    field.value = '';
    update();
    app.openSnippet(result);
  }}, text('Показать итоги', 'See my recap'), icon(ICONS.next));
  function update() {
    const tooBig = field.value.length > MAX_PASTE;
    clear.hidden = !field.value;
    hint.textContent = tooBig ? text('Скопируйте меньше сообщений или выберите файл во вкладке «Весь чат».',
      'Copy fewer messages or choose a file under Full chat.') : '';
    run.disabled = tooBig || !field.value.trim();
  }
  field.addEventListener('input',update);
  const pastePanel = h('div.import-panel', {id:'import-paste'},
    h('div.paste-label', h('label', {for:'paste-text'}, text('Фрагмент чата','Chat excerpt')), clear),
    h('p.sub', ios
      ? text('Выделите сообщения в Telegram → «Поделиться» → «Скопировать». Вернитесь сюда и вставьте текст.',
        'Select messages in Telegram → Share → Copy. Come back here and paste the text.')
      : text('Выделите сообщения в чате, нажмите «Копировать» и вставьте их сюда.',
        'Select messages in a chat, copy them and paste them here.')),
    field, hint, run,
    h('p.sub', text('Текст остаётся на устройстве.', 'Your text stays on this device.')));
  const pasteTab = h('button', { type:'button', id:'paste-mode', 'aria-controls':'import-paste', onclick:()=>mode(true) }, text('Без файла','Paste text'));
  const fileTab = h('button', { type:'button', id:'file-mode', 'aria-controls':'import-files', onclick:()=>mode(false) }, text('Весь чат','Full chat'));
  function mode(paste) {
    pasteTab.setAttribute('aria-pressed',String(paste));
    fileTab.setAttribute('aria-pressed',String(!paste));
    pastePanel.hidden = !paste;
    filesPanel.hidden = paste;
  }
  mode(!app.errors?.length && (app.preferPaste ?? (phoneLayout || !!app.host)));
  const drop = h(
    'div.drop',
    h('div.import-mode', {role:'group','aria-label':text('Как добавить чат','How to add your chat')}, pasteTab, fileTab),
    pastePanel, filesPanel,
    h('button.link-btn.clip-demo', {type:'button',onclick:app.openDemo}, T('landing.dropDemo'))
  );

  let depth = 0;
  const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  const over = (on) => {
    // The prompt is shorter than the title: in a narrow window it would take one line
    // instead of two and pull the zone out from under the file being dragged.
    dropTitle.style.minHeight = on ? dropTitle.offsetHeight + 'px' : '';
    drop.classList.toggle('is-over', on);
    dropTitle.textContent = on ? T('landing.dropActive') : fileTitle;
  };
  const onEnter = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth++;
    over(true);
  };
  const onOver = (e) => hasFiles(e) && e.preventDefault();
  const onLeave = (e) => {
    if (!hasFiles(e)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) over(false);
  };
  const onDrop = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    over(false);
    dropReader(e.dataTransfer)().then((files) => files.length && app.loadFiles(files));
  };
  // Ctrl+V with a copied file works too.
  const onPaste = (e) => {
    const files = e.clipboardData ? [...e.clipboardData.files] : [];
    if (files.length) {
      e.preventDefault();
      app.loadFiles(files);
    } else if (e.target !== field && e.clipboardData && !e.defaultPrevented) {
      const pasted = e.clipboardData.getData('text/plain');
      if (!pasted.trim()) return;
      e.preventDefault();
      mode(true);
      field.value = pasted;
      update();
      field.focus();
    }
  };
  window.addEventListener('paste', onPaste);
  disposers.push(() => window.removeEventListener('paste', onPaste));
  disposers.push(() => { field.value = ''; });
  for (const [type, fn] of [['dragenter', onEnter], ['dragover', onOver], ['dragleave', onLeave], ['drop', onDrop]]) {
    window.addEventListener(type, fn);
    disposers.push(() => window.removeEventListener(type, fn));
  }

  const errors = app.errors && app.errors.length
    ? h(
        'div.alert',
        { role: 'alert' },
        h('strong', T('errors.title')),
        h('ul', app.errors.map((e) => {
          const key = 'errors.' + e.code;
          const msg = T(key) === key ? T('errors.unknown') : T(key);
          return h('li', e.name ? h('b', e.name + ': ') : null, msg);
        }))
      )
    : null;

  // ---- live preview --------------------------------------------------------------
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const caption = h('p.caption');
  const phone = h('button.phone', { type: 'button', 'aria-label': T('landing.previewOpen'), title: T('landing.previewOpen'), onclick: () => app.openDemoStory() }, canvas);
  let slides = [];
  let idx = 0;
  let t = 0;
  let last = 0;
  let raf = 0;
  let visible = true;
  const still = reducedMotion();
  const PER = 3.4;

  const size = () => {
    const w = phone.clientWidth || 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(w * dpr);
    const ch = Math.round((cw * 16) / 9);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
  };
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (visible && slides.length) {
      t += dt;
      if (t > PER) {
        t = 0;
        idx = (idx + 1) % slides.length;
      }
      renderSlide(canvas, slides[idx], t);
    }
    raf = requestAnimationFrame(tick);
  };
  const setDemo = (demo) => {
    if (!demo) return;
    slides = demo.slides;
    caption.textContent = T('landing.previewCaption', { title: demo.title });
    size();
    cancelAnimationFrame(raf);
    // Paint something at once: the loop only runs while the preview is on screen.
    renderSlide(canvas, slides[0], FINAL);
    if (!still) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver((entries) => (visible = entries[0].isIntersecting));
    io.observe(phone);
    disposers.push(() => io.disconnect());
  }
  const onResize = () => {
    size();
    if (still && slides.length) renderSlide(canvas, slides[0], FINAL);
  };
  window.addEventListener('resize', onResize);
  disposers.push(() => window.removeEventListener('resize', onResize), () => cancelAnimationFrame(raf));

  // ---- sections ------------------------------------------------------------------
  const drawing = h('span.gift-sample-art', { 'aria-hidden': 'true' });
  // Static application artwork, independent of the selected chat.
  drawing.innerHTML = coverArt();
  const giftSample = h('button.gift-sample', { type:'button', 'aria-haspopup':'dialog', onclick:app.openSample },
    drawing, h('span', h('strong', text('Итоги для друга', 'Recap for a friend')),
      h('span', text('Смотреть пример из 6 экранов', 'Preview the six-page gift'))), icon(ICONS.next));
  const hero = h(
    'section.hero.wrap',
    h(
      'div.hero-copy',
      h('p.eyebrow', app.host ? text('Итоги переписки', 'Chat recap') : T('landing.eyebrow')),
      h('h1', app.host ? text('Ваш чат в цифрах', 'Your chat in numbers') : T('landing.h1')),
      h('p.lead', text('Вставьте несколько сообщений или выберите файл за весь год.',
        'Paste a few messages or choose an export for your year in review.')),
      errors,
      app.host?.previewYear && h('button.btn.btn-hot', {type:'button',id:'year-preview',onclick:app.host.previewYear},
        text('Выбор чата · демо', 'Chat picker · demo'),icon(ICONS.next)),
      drop,
      giftSample,
      app.host && h('button.link-btn.tg-browser', { type:'button', onclick: app.host.openBrowser }, text('Открыть сайт в браузере', 'Open website in browser'))
    ),
    h('div.hero-preview', phone, caption),
    h('ul.trust', L.dict.landing.trust.map((x) => h('li', h('strong', icon(ICONS.check), x.t), x.d)))
  );

  const inside = h(
    'section.section.wrap',
    h('div.section-head', h('h2', T('landing.insideTitle'))),
    h('ul.inside', L.dict.landing.inside.map((x, i) => h('li', h('i', { style: { background: STRIPES[i % STRIPES.length] } }), h('h3', x.t), h('p', x.d))))
  );

  const tabsDef = [['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram']];
  let tab = 'telegram';
  const stepsBox = h('div', { id: 'how-panel' });
  const tabButtons = tabsDef.map(([key, name]) =>
    h('button.tab', { type: 'button', 'aria-controls': 'how-panel', onclick: () => showTab(key) }, name)
  );
  function showTab(key) {
    tab = key;
    tabButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(tabsDef[i][0] === tab)));
    fill(stepsBox, h('ol.steps', L.dict.how[key].map((s) => h('li', h('span', s)))), key === 'telegram' ? h('p.note', T('how.telegramNote')) : null);
  }
  showTab(tab);
  const site = siteLabel();
  const howSection = h('section.section.wrap', { id: 'how' }, h('div.section-head', h('h2', T('how.title'))), h('div.tabs', { role: 'group', 'aria-label': T('how.title') }, tabButtons), stepsBox,
    h('div.how-actions', h('button.btn.btn-hot', {type:'button',onclick:()=>input.click()}, icon(ICONS.upload),T('landing.dropButton')),
      site && h('span.sub',text('На компьютере откройте ', 'On your computer, open '), h('b', site))));

  const faqItems = L.dict.faq.items.map((x, i) => h('details', i === 0 ? { open: true } : null, h('summary', x.q), h('p', x.a + (i === 0 && STANDALONE ? ' ' + T('faq.standalone') : ''))));
  const faq = h('section.section.wrap', h('div.section-head', h('h2', T('faq.title'))), h('div.faq', faqItems));

  const foot = h('footer.foot.wrap', h('p', T('footer.disclaimer')), h('p', T('footer.privacy'), REPO ? [' ', h('a', { href: REPO, target: '_blank', rel: 'noopener' }, T('common.source'))] : null));

  const node = h('div', topBar(app), h('main', hero, howSection, inside, faq), foot);
  if (app.demo) setDemo(app.demo);

  return {
    node,
    setDemo,
    dispose() {
      disposers.forEach((fn) => fn());
    },
  };
}
