// One-time provisioning for a dedicated bot. Never import this into the Mini App.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const appUrl = 'https://sidikov213.github.io/Chatograf/telegram/';
const menu = { type: 'web_app', text: 'Итоги', web_app: { url: appUrl } };
const ru = {
  description: 'Кто чаще начинает разговор и в какой час ваш чат оживает? Откройте Чатограф и попробуйте демо или выберите файл экспорта внутри приложения. Переписка обрабатывается на устройстве. Не отправляйте файл в чат с ботом.',
  short_description: 'Итоги года по переписке. Выберите экспорт чата в мини-приложении и сохраните карточки для друзей.',
};
const en = {
  description: 'Who starts the most conversations? When is your chat busiest? Open Chatograph to try the demo or select a chat export inside the app. Analysis runs on your device. Please do not send your file to the bot.',
  short_description: 'Your chat in review. Pick a chat export inside the Mini App and save cards to share with friends.',
};

const usage = 'node tools/telegram-setup.mjs --bot USERNAME [--apply] [--stdin]';
class SetupError extends Error {}

function options(args) {
  const parsed = { apply: false, stdin: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--bot' && !parsed.username) parsed.username = args[++i]?.replace(/^@/, '');
    else if (args[i] === '--apply') parsed.apply = true;
    else if (args[i] === '--stdin') parsed.stdin = true;
    else throw new SetupError(usage);
  }
  if (!/^[a-z0-9_]{2,29}bot$/i.test(parsed.username || '')) throw new SetupError(usage);
  return parsed;
}

async function readToken({ stdin }) {
  if (!stdin && process.env.CHATOGRAF_BOT_TOKEN) return process.env.CHATOGRAF_BOT_TOKEN;
  const input = process.stdin;
  if (!input.isTTY && !stdin) throw new SetupError('Для ввода токена откройте терминал или используйте --stdin.');
  // Suppress readline’s echo and history, including when a token is pasted.
  const output = new Writable({ write(_data, _encoding, done) { done(); } });
  const rl = createInterface({ input, output, terminal: !!input.isTTY, historySize: 0 });
  rl.on('SIGINT', () => rl.close());
  if (input.isTTY) process.stderr.write('Токен нового бота (ввод скрыт) › ');
  try {
    for await (const line of rl) return line;
    throw new SetupError('Ввод отменён.');
  } finally {
    rl.close();
    if (input.isTTY) process.stderr.write('\n');
  }
}

function telegram(token, fetchImpl) {
  if (!/^\d{1,20}:[A-Za-z0-9_-]{20,128}$/.test(token)) throw new SetupError('Проверьте формат токена.');
  return async (method, params = {}) => {
    let response, body;
    try {
      response = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(params),
      });
      body = await response.json();
    } catch {
      // Fetch errors and response bodies may contain the authenticated URL.
      throw new SetupError(`Telegram не ответил на ${method}. Проверьте соединение и повторите проверку.`);
    }
    if (!response.ok || body?.ok !== true || body.result == null) {
      throw new SetupError(`Telegram отклонил ${method} (HTTP ${response.status}). Повторите проверку без --apply.`);
    }
    return body.result;
  };
}

async function differences(call) {
  const changes = [];
  const button = await call('getChatMenuButton');
  if (button.type !== menu.type || button.text !== menu.text || button.web_app?.url !== appUrl) {
    changes.push({ label: 'кнопка меню', method: 'setChatMenuButton', data: { menu_button: menu } });
  }
  for (const [language_code, texts] of [['', ru], ['ru', ru], ['en', en]]) {
    for (const [name, field, title] of [
      ['MyDescription', 'description', 'описание'],
      ['MyShortDescription', 'short_description', 'профиль'],
    ]) {
      const current = await call('get' + name, { language_code });
      if (typeof current[field] !== 'string') throw new SetupError('Не удалось проверить описание бота.');
      if (current[field] !== texts[field]) {
        changes.push({
          label: `${title} (${language_code || 'по умолчанию'})`, method: 'set' + name,
          data: { language_code, [field]: texts[field] },
        });
      }
    }
  }
  return changes;
}

export async function setupBot(args, { getToken = readToken, fetchImpl = globalThis.fetch, log = console.log } = {}) {
  if (args.length === 1 && args[0] === '--help') {
    log(usage);
    return 0;
  }
  const opts = options(args);
  const call = telegram((await getToken(opts)).trim(), fetchImpl);
  const bot = await call('getMe');
  if (!bot.is_bot || bot.username?.toLowerCase() !== opts.username.toLowerCase()) {
    throw new SetupError('Токен не принадлежит указанному боту. Ничего не изменено.');
  }
  log(`@${opts.username} · ${appUrl}`);
  const pending = await differences(call);
  if (pending.length) log('Отличаются ' + pending.map(change => change.label).join(', ') + '.');
  if (opts.apply && pending.length) {
    for (const { method, data } of pending) {
      if ((await call(method, data)) !== true) throw new SetupError(`Нет подтверждения ${method}. Повторите проверку.`);
    }
    if ((await differences(call)).length) throw new SetupError('Настройки ещё не совпадают. Повторите проверку без --apply.');
  }
  const verified = opts.apply || !pending.length;
  log(verified ? 'Меню и описания проверены.' : 'Только проверка. Для записи добавьте --apply.');
  if (bot.has_main_web_app === true) {
    log(`Main Mini App включено. Проверьте адрес вручную через https://t.me/${opts.username}?startapp`);
  } else {
    log('Включите Main Mini App у @BotFather и укажите адрес выше.');
  }
  return verified && bot.has_main_web_app === true ? 0 : 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  setupBot(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(err => {
    console.error(err instanceof SetupError ? err.message : 'Ошибка настройки. Проверьте параметры и соединение.');
    process.exitCode = 1;
  });
}
