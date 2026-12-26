import test from 'node:test';
import assert from 'node:assert/strict';
import { setupBot } from '../tools/telegram-setup.mjs';

const fake = ['0', 'x'.repeat(35)].join(':');
const command = ['--bot', '@Sample_ItogiBot'];
const apply = [...command, '--apply'];

// No process credentials, file access or live Telegram calls.
function mock({ main = true, username = 'sample_itogibot', persist = true } = {}) {
  const calls = [], output = [], values = new Map();
  const deps = {
    getToken: async () => fake,
    log: line => output.push(line),
    fetchImpl: async (url, request) => {
      const method = url.split('/').pop();
      assert.equal(url, 'https://api.telegram.org/bot' + fake + '/' + method);
      assert.equal(request.method, 'POST');
      assert.equal(request.redirect, 'error');
      const data = JSON.parse(request.body);
      assert.equal('chat_id' in data, false);
      calls.push({ method, data });
      const key = method.slice(3) + '-' + (data.language_code || '');
      let result;
      if (method === 'getMe') result = { username, is_bot: true, has_main_web_app: main };
      else if (method.startsWith('set')) {
        assert.ok(['setMyDescription', 'setMyShortDescription', 'setChatMenuButton'].includes(method));
        if (persist) values.set(key, data.menu_button || data);
        result = true;
      } else result = values.get(key) || { type: 'default', description: '', short_description: '' };
      return Response.json({ ok: true, result });
    },
  };
  return { deps, output, calls, values, writes: () => calls.filter(c => c.method.startsWith('set')) };
}

test('bot setup requires a valid expected username before asking for a token', async () => {
  for (const args of [[], ['--apply'], ['--bot'], ['--bot','chat'], ['--bot','bad/namebot'], [...command,'--token',fake]]) {
    const { deps, calls } = mock();
    let read = false;
    await assert.rejects(setupBot(args, { ...deps, getToken: async () => { read = true; } }), /--bot USERNAME/);
    assert.equal(read, false);
    assert.equal(calls.length, 0);
  }
});

test('wrong bot stops at getMe even in apply mode', async () => {
  const { calls, deps } = mock({ username: 'other_bot' });
  await assert.rejects(setupBot(apply, deps), /не принадлежит/);
  assert.deepEqual(calls.map(c => c.method), ['getMe']);
});

test('read-only by default and isolated from real bot settings', async () => {
  const { calls, deps, writes, output } = mock({ main: false });
  assert.equal(await setupBot(command, deps), 2);
  assert.equal(calls.length, 8);
  assert.equal(writes().length, 0);
  assert.match(output.join(' '), /BotFather/);
  assert.doesNotMatch(output.join(' '), /startapp/);
});

test('sets the global Mini App menu and RU/EN profiles, checks values and skips matching updates', async () => {
  const { calls, deps, writes, output, values } = mock();
  assert.equal(await setupBot(apply, deps), 0);
  assert.equal(writes().length, 7);
  assert.deepEqual(values.get('ChatMenuButton-'), {
    type: 'web_app', text: 'Итоги', web_app: { url: 'https://sidikov213.github.io/Chatograf/telegram/' },
  });
  for (const lang of ['', 'ru', 'en']) {
    const { description } = values.get('MyDescription-' + lang);
    const { short_description } = values.get('MyShortDescription-' + lang);
    assert.ok(description.length > 10 && description.length <= 512);
    assert.ok(short_description.length > 10 && short_description.length <= 120);
    assert.match(description, lang === 'en' ? /Chatograph/ : /Чатограф/);
  }
  assert.match(output.join(' '), /t\.me\/Sample_ItogiBot\?startapp/);
  assert.ok(!output.join(' ').includes(fake));
  calls.length = 0;
  assert.equal(await setupBot(apply, deps), 0);
  assert.equal(writes().length, 0);
  values.set('MyShortDescription-en', { short_description: 'outdated' });
  assert.equal(await setupBot(apply, deps), 0);
  assert.equal(writes().length, 1);
  assert.equal(writes()[0].method, 'setMyShortDescription');
  assert.equal(writes()[0].data.language_code, 'en');
});

test('a configured menu does not imply a main Mini App', async () => {
  const { deps, writes, output } = mock({ main: false });
  assert.equal(await setupBot(apply, deps), 2);
  assert.equal(writes().length, 7);
  assert.match(output.join(' '), /Меню и описания проверены/);
  assert.doesNotMatch(output.join(' '), /startapp/);
});

test('requires a successful read-back, even when Telegram answered true', async () => {
  const { deps } = mock({ persist: false });
  await assert.rejects(setupBot(apply, deps), /не совпадают/);
});

test('never echoes API URLs, malformed tokens or error bodies', async () => {
  const { deps, output } = mock();
  for (const overrides of [
    { getToken: async () => fake + '/unexpected' },
    { fetchImpl: async url => { throw new Error(url); } },
    { fetchImpl: async () => Response.json({ok: false, description: fake}, {status: 401}) },
    { fetchImpl: async () => new Response(fake) },
  ]) {
    await assert.rejects(setupBot(apply, { ...deps, ...overrides }), err => {
      assert.ok(!err.message.includes(fake));
      assert.ok(!err.message.includes('api.telegram.org'));
      return true;
    });
    assert.ok(!output.join(' ').includes(fake));
  }
});
