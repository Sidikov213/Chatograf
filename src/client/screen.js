import { h, fill, icon, ICONS, logoSvg, nextFrame } from '../ui/dom.js';
import { detectLang, makeI18n } from '../i18n/index.js';
import { coverArt } from '../gift/art.js';
import { showYearReport } from '../main.js';
import { sampleDialogs } from './sample.js';

export function startClient(connect = null) {
  const root = document.getElementById('app');
  let lang = detectLang(navigator.languages || [navigator.language]);
  const t = (ru, en) => lang === 'ru' ? ru : en;
  const txt = (ru, en) => h('p.year-sub', t(ru,en));
  const title = (ru,en) => h('h1',{tabindex:'-1'},t(ru,en));
  const btn = (label,fn,primary=false) => h(primary?'button.btn.btn-hot':'button.btn', {type:'button',onclick:fn}, label, primary && icon(ICONS.next));
  const warning = () => t('Выход не подтверждён. Откройте Telegram → Настройки → Устройства и завершите сеанс Chatograf · Personal Web.',
    'Sign-out was not confirmed. Open Telegram → Settings → Devices and terminate Chatograf · Personal Web.');
  let current = null;
  function show(...body) {
    document.documentElement.lang = lang;
    document.title = t('Чатограф · Выбор чата','Chatograph · Choose a chat');
    const change = btn(lang==='ru'?'EN':'RU',()=>{lang=lang==='ru'?'en':'ru';home();});
    const end = h('button.link-btn.year-end',{type:'button',onclick:()=>cancel(current)},current?.demo?t('Закрыть','Close'):t('Выйти','Sign out'));
    const bar = h('header.year-top',h('strong.logo',logoSvg(), t('Чатограф','Chatograph')),current?end:change);
    fill(root,h('div.year-wrap',bar,h('main.year-shell',...body)));
    window.scrollTo(0,0);
    root.querySelector('h1')?.focus({preventScroll:true});
  }
  function home() {
    const art = h('div.year-art',{'aria-hidden':'true'});
    art.innerHTML = coverArt();
    const card = h('div.year-cover',h('div',h('b', t('Итоги года','Year in review')),
      title('Один чат. Целый год.','One chat. One year.')),art);
    const demo = btn(t('Выбрать демочат','Choose a sample chat'),()=>run(true),!connect);
    demo.id = 'year-demo';
    if (!connect) {
      show(card,h('span.year-tag',t('Демонстрация','Preview')),
        txt('Проверьте выбор чата и года на четырёх вымышленных переписках. Вход в Telegram отключён.',
          'Try the chat and year picker with four fictional conversations. Telegram sign-in is disabled.'),demo);
      return;
    }
    const checkbox = h('input',{type:'checkbox',onchange:()=>{enter.disabled=!checkbox.checked;}});
    const enter = btn(t('Подключить свой аккаунт','Connect my account'),()=>{if(checkbox.checked)run(false);},true);
    enter.disabled = true;
    show(card,h('span.year-tag',t('Личный веб-клиент','Personal web client')),
      txt('Чатограф — независимый клиент Telegram API. Вход создаёт полноценный сеанс с доступом ко всему аккаунту. Telegram передаст список диалогов с последними сообщениями.',
        'Chatograph is an independent Telegram API client. Signing in creates a session with full account access. Telegram sends the dialog list including recent message previews.'),
      txt('Для итогов запрашиваем историю выбранного чата. Считаем на устройстве и завершаем сеанс перед показом отчёта. Если вкладка закроется раньше, проверьте «Устройства» в Telegram.',
        'We request history for your selected chat, calculate locally and sign out before showing results. If the tab closes early, check Devices in Telegram.'),
      h('label.year-consent',checkbox,t('Понимаю объём доступа и разрешаю расчёт на этом устройстве.','I understand this access and agree to local processing.')),
      enter,demo);
  }

  function busy(message,detail='') {
    const label=h('p.year-sub',{role:'status'},detail);
    show(h('div.spinner'),h('h1',{tabindex:'-1'},message),label);
    return label;
  }

  function touch(task) {
    clearTimeout(task.timer);
    if (!task.demo && !task.ending) task.timer = setTimeout(()=>cancel(task,true), 5*60*1000);
  }
  function closeSession(task) {
    if (!task.closing) {
      task.ending=true;
      clearTimeout(task.timer);
      task.controller.abort();
      task.closing = task.session ? task.session.close() : Promise.resolve(true);
      task.session = null;
    }
    return task.closing;
  }
  function finish(task) {
    if (task !== current) return;
    task.controller.abort();
    task.catalogue=null;
    clearTimeout(task.timer);
    current = null;
  }
  function errorScreen(message) {
    show(title('Проверим ещё раз?', 'Try again?'),h('p.year-sub',{role:'alert'},message),
      btn(t('В начало','Back to start'),home,true));
  }
  async function cancel(task, idle=false) {
    if (!task || task.ending) return;
    const pending = closeSession(task);
    if(!task.demo) busy(t('Завершаем сеанс','Signing out'));
    const ok = await pending;
    if(task!==current) return;
    finish(task);
    if(!ok) errorScreen(warning());
    else if(idle) errorScreen(t('Сеанс завершён после пяти минут бездействия.', 'Signed out after five minutes of inactivity.'));
    else home();
  }
  window.addEventListener('pagehide',()=>{
    if (current) { closeSession(current); finish(current); }
    root.replaceChildren();
  });
  window.addEventListener('pageshow',e=>{ if(e.persisted) location.reload(); });
  for (const event of ['pointerdown','keydown','input']) {
    root.addEventListener(event,()=>{ if (current) touch(current); });
  }

  // Ask only for the current step. Dispose of the controls on submit or cancellation.
  function ask(task, heading, hint, fields, action) {
    const {signal} = task.controller;
    signal.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const inputs = fields.map(f=>h('input',{type:f.type||'text',required:true,autocomplete:'off',spellcheck:'false',
        autocorrect:'off',autocapitalize:'off',inputmode:f.inputmode,maxlength:f.max,placeholder:f.placeholder,pattern:f.pattern}));
      const wipe=()=>inputs.forEach(el=>{el.value='';});
      const abort=()=>{wipe();reject(new DOMException('Aborted','AbortError'));};
      signal.addEventListener('abort',abort,{once:true});
      const submit = btn(action,()=>{
        if(signal.aborted || !inputs.every(el=>el.reportValidity())) return;
        const values = Object.fromEntries(fields.map((f,i)=>[f.key,inputs[i].value]));
        submit.disabled=true;
        wipe();
        signal.removeEventListener('abort',abort);
        resolve(values);
      },true);
      inputs.forEach((field,i)=>field.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&!e.isComposing) {e.preventDefault();if(inputs[i+1])inputs[i+1].focus();else submit.click();}
      }));
      show(h('span.year-tag',t('Независимый клиент','Independent client')),
        h('h1',{tabindex:'-1'},heading),h('p.year-sub',hint),
        fields.map((f,i)=>h('label.year-field',f.label,inputs[i])),submit);
    });
  }

  function choose(task, dialogs, note) {
    const {signal}=task.controller;
    return new Promise((resolve,reject)=>{
      const abort=()=>reject(new DOMException('Aborted','AbortError'));
      signal.addEventListener('abort',abort,{once:true});
      const now = new Date();
      const last = now.getFullYear();
      const year = h('select.select',{id:'year-picker','aria-label':t('Год','Year')},
        Array.from({length:last-2013},(_,i)=>h('option',{value:last-i,selected:i===(now.getMonth()<2?1:0)},String(last-i))));
      const list=h('div.year-list');
      const status=h('p.year-sub',{role:'status'},note);
      const search=h('input',{id:'year-search',type:'search',autocomplete:'off',spellcheck:'false',
        'aria-label':t('Поиск по названию','Filter by name'),placeholder:t('Поиск по загруженным чатам','Search loaded chats'),oninput:draw});
      const submit=btn(t('Получить итоги','Get my recap'),()=>{
        if(!picked || signal.aborted) return;
        signal.removeEventListener('abort',abort);
        submit.disabled=true;
        resolve({item:picked,year:Number(year.value)});
      },true);
      submit.id='year-read';
      submit.disabled=true;
      const more = btn(t('Показать ещё','Load more'),async()=>{
        more.disabled=true;
        try {
          const page = await dialogs.more();
          if(signal.aborted)return;
          all.push(...page.items);
          more.hidden = task.done = page.done;
          more.disabled=false;
          draw();
        } catch(e) {reject(e);}
      });
      more.id='year-more';
      const all=task.catalogue ??= [];
      let picked;
      function draw() {
        const q=search.value.trim().toLowerCase();
        const matches=all.filter(item=>item.title.toLowerCase().includes(q));
        if(!matches.includes(picked)) picked=null;
        submit.disabled=!picked;
        fill(list,matches.map(item=>{
          const name=item.title||t('Без названия','Untitled');
          const initial=Array.from(name)[0].toUpperCase();
          return h('button.year-peer',{type:'button','aria-pressed':String(item===picked),onclick:e=>{
            picked=item;
            for (const row of list.children) row.setAttribute('aria-pressed',String(row===e.currentTarget));
            submit.disabled=false;
          }},h('i',{'aria-hidden':'true'},initial),h('span',h('bdi',name),h('small',item.type==='group'?t('Группа','Group'):t('Личный чат','Private chat'))),icon(ICONS.check));
        }));
        status.textContent = !matches.length ? t('Совпадений пока нет.','No matches so far.') : note;
      }
      show(h('span.year-tag',task.demo?t('Демочаты','Demo chats'):t('Сеанс активен','Signed in')),
        h('div.year-title',title('Выберите чат','Choose a chat'),year),search,
        status,list,more,h('div.year-sticky',submit));
      if(all.length || task.done) {
        more.hidden=!!task.done;
        draw();
      } else {
        status.textContent=t('Получаем список чатов…','Loading chats…');
        more.click();
      }
    });
  }

  async function run(demo) {
    if(current) return;
    const task=current={controller:new AbortController(),demo};
    const signal=task.controller.signal;
    touch(task);
    try {
      let dialogs=demo?sampleDialogs(lang,signal):await connect({
        t,ask:(...args)=>ask(task,...args),busy:(...args)=>{signal.throwIfAborted();busy(...args);},
        attach:session=>{if(signal.aborted){session.close();signal.throwIfAborted();}task.session=session;},
      });
      let chat,note='';
      for (;;) {
        signal.throwIfAborted();
        const {item,year}=await choose(task,dialogs,note);
        const progress=busy(t('Собираем итоги','Preparing your recap'),item.title);
        const L=makeI18n(lang);
        await nextFrame();
        signal.throwIfAborted();
        chat=await dialogs.read(item,year,({count})=>{
          if(!signal.aborted){progress.textContent=L.count('message',count);touch(task);}
        });
        if(chat.messages.length)break;
        note=t('За этот год нет сообщений. Выберите другой период.','No messages that year. Choose another period.');
      }
      dialogs=null;
      task.catalogue=null;
      if(task.ending)return;
      if(!demo) busy(t('Завершаем сеанс','Signing out'));
      const ok=await closeSession(task);
      if(task!==current)return;
      finish(task);
      if(!ok){errorScreen(warning());return;}
      // Lock the renderer down to the same network policy as the offline app.
      document.head.append(h('meta',{'http-equiv':'Content-Security-Policy',content:"connect-src 'none'"}));
      task.report=true;
      await showYearReport(chat,lang,demo?t('Демо · вымышленная переписка','Demo · fictional conversation'):
        t('Сеанс завершён · расчёт на устройстве','Signed out · computed on your device'));
    } catch (e) {
      if(task!==current || task.ending){
        if(!current && task.report) errorScreen(t('Не удалось построить отчёт.','Could not display the report.'));
        return;
      }
      if(task.session) busy(t('Завершаем сеанс','Signing out'));
      const ok=await closeSession(task);
      if(task!==current)return;
      finish(task);
      const message = e?.code==='history_too_large' ? t('Чат слишком большой для этой сборки. Выберите другой год или воспользуйтесь экспортом.', 'This chat is too large. Try another year or use a file export.')
        : e?.text==='API_ID_INVALID' || e?.message==='api' ? t('Проверьте реквизиты своего приложения.', 'Check your application settings.')
        : e?.text==='PHONE_NUMBER_INVALID' ? t('Проверьте номер и код страны.', 'Check your phone number and country code.')
        : e?.message==='invalid' ? t('Telegram не подтвердил вход. Проверьте данные.', 'Telegram could not verify the sign-in.')
        : e?.message==='unsupported' ? t('Telegram предложил неподдерживаемый способ входа.', 'Telegram requested an unsupported sign-in method.')
        : e?.text?.startsWith('FLOOD_WAIT') ? t('Telegram просит сделать паузу. Попробуйте позже.','Telegram has requested a pause. Please try later.')
        : t('Не удалось завершить запрос. Проверьте соединение и настройки приложения.', 'The request failed. Check your connection and app settings.');
      errorScreen(ok?message:warning());
    }
  }
  home();
}
