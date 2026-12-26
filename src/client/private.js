// Standalone personal build only. This module is never imported by the bot,
// public preview, local report renderer or offline file-analyser entry point.
import { TelegramClient, MemoryStorage, WebCryptoProvider, WebPlatform } from '@mtcute/web';
import wasmInput from '@mtcute/wasm/mtcute.wasm';
import { sessionFor } from './session.js';
import { createDialogs } from './dialogs.js';
import { startClient } from './screen.js';

class QuietBrowser extends WebPlatform {
  constructor() {
    super();
    this.log = () => {};
    // The session owns cleanup, including attempted server-side logout.
    this.beforeExit = () => () => {};
  }
  getDefaultLogLevel() { return 0; }
  getDeviceModel() { return 'Chatograf · Personal Web'; }
}

async function connect(ctx) {
  const { ask, t, busy, attach } = ctx;
  const config = await ask(t('Личная сборка', 'Personal build'),
    t('Нужны реквизиты вашего приложения из my.telegram.org/apps. Они используются только в этой вкладке. Токен бота сюда не подходит.',
      'Use your own application details from my.telegram.org/apps. They are held in this tab only. A bot token cannot be used here.'),
    [
      {label:'API ID', key:'id', pattern:'[1-9][0-9]{0,9}', inputmode:'numeric', max:10},
      {label:'API hash', key:'hash', pattern:'[a-fA-F0-9]{32}', type:'password', max:32},
    ], t('Далее','Continue'));
  if (!Number.isSafeInteger(+config.id) || +config.id > 2147483647) throw new Error('api');
  const account = await ask(t('Вход в личный клиент','Sign in to your personal client'),
    t('Укажите свой номер с кодом страны. Это отдельный сеанс Telegram с доступом к аккаунту. Вводите данные только в собственной локальной сборке.',
      'Include the country code. This creates a separate Telegram session with account access. Use only a local build you control.'),
    [{label:t('Ваш номер','Your phone number'),key:'phone',type:'tel',pattern:'\\+[0-9]{7,15}',placeholder:'+…',max:16}],
    t('Запросить код у Telegram','Request code from Telegram'));
  busy(t('Подключение к Telegram','Connecting to Telegram'));
  const client = new TelegramClient({
    apiId: +config.id, apiHash: config.hash, storage: new MemoryStorage(),
    crypto: new WebCryptoProvider({wasmInput:await WebAssembly.compile(wasmInput)}), platform: new QuietBrowser(),
    logLevel: 0, disableUpdates: true,
    initConnectionOptions: {deviceModel:'Chatograf · Personal Web',appVersion:'1.0'},
  });
  config.hash = '';
  const session = sessionFor(client);
  attach(session);
  let method;
  await session.login((tg, signal) => tg.start({
    phone: account.phone, abortSignal: signal,
    codeSentCallback(sent) {
      method = sent.type;
      // Email verification needs a separate sign-in flow, not a phoneCode.
      if (!['app','sms','call','sms_word','sms_phrase'].includes(method)) throw new Error('unsupported');
    },
    code: async () => {
      const field = await ask(t('Подтверждение входа','Confirm sign-in'),
        method === 'app'
          ? t('Проверьте уведомление Telegram. Код подтверждает вход именно в эту личную сборку. Не пересылайте его.',
            'Check your Telegram notification. The code signs this personal build in. Never forward it.')
          : t('Подтвердите вход способом, указанным Telegram. Не пересылайте код.',
            'Confirm sign-in using the method indicated by Telegram. Never forward your code.'),
        [{label:t('Код входа','Sign-in code'),key:'code',type:'password',inputmode:method.startsWith('sms_')?'text':'numeric',max:128}],
        t('Войти','Sign in'));
      busy(t('Проверка входа','Checking sign-in'));
      return field.code;
    },
    password: async () => {
      const field = await ask(t('Двухэтапная проверка','Two-step verification'),
        t('На аккаунте включён облачный пароль. Проверку выполняет библиотека клиента на этом устройстве.',
          'Two-step verification is on. The client library performs the password check on this device.'),
        [{label:t('Облачный пароль','Two-step password'),key:'secret',type:'password',max:512}],
        t('Подтвердить','Confirm'));
      busy(t('Проверка входа','Checking sign-in'));
      return field.secret;
    },
    invalidCodeCallback: () => { throw new Error('invalid'); },
  }));
  account.phone = '';
  return createDialogs(client, session.signal);
}

// Never accept a linked sign-in request or launch inside a frame, including a Mini App.
const local = location.protocol === 'file:' && !location.host ||
  location.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
if (local && isSecureContext && window.self === window.top && !window.opener &&
    !location.search && !location.hash && !window.TelegramWebviewProxy && !document.referrer) {
  startClient(connect);
} else {
  document.getElementById('app').textContent =
    'Личный клиент доступен только при прямом открытии своего локального файла или localhost. / Open your own local file or localhost directly.';
}
