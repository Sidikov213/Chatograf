import test from 'node:test';
import assert from 'node:assert/strict';
import { Chat, User } from '@mtcute/core';
import { iterDialogs, iterHistory } from '@mtcute/core/methods.js';
import { createDialogs } from '../src/client/dialogs.js';

const user = (id, fields) => new User({ _: 'user', id, firstName: 'Ким', accessHash: {}, ...fields });
const group = (id, fields) => new Chat({ _: 'chat', id, title: 'Клуб', accessHash: {}, ...fields });
const dialog = (peer) => ({ peer, get lastMessage() { assert.fail('requested a preview'); } });

test('dialogs: only ordinary people and available groups, no private fields on returned items', async () => {
  const client = {
    async *iterDialogs(params) {
      assert.deepEqual(params, { archived: 'keep' });
      yield* [
        user(1, { self: true }), user(2, { bot: true }), user(3, { deleted: true }), user(777000),
        group(4, { left: true }), group(5, { deactivated: true }), group(6, { _: 'chatForbidden' }),
        group(7, { _: 'channel', broadcast: true }), group(8, { _: 'channel', monoforum: true }),
        group(9, { _: 'community' }), group(10, { _: 'channel', megagroup: true, left: true }),
        user(11), user(11), user(12), group(11),
        group(13, { _: 'channel', megagroup: true, title: 'Парк' }),
      ].map(dialog);
    },
  };
  const { items, done } = await createDialogs(client).more();
  assert.equal(done, true);
  assert.deepEqual(items, [
    { title: 'Ким', type: 'personal' }, { title: 'Ким', type: 'personal' },
    { title: 'Клуб', type: 'group' }, { title: 'Парк', type: 'group' },
  ]);
  assert.ok(items.every(Object.isFrozen));
  assert.ok(items.every((item) => Reflect.ownKeys(item).length === 2));
});

test('dialogs: one call scans at most 100 records, returns at most 40, and deduplicates across pages', async () => {
  let scanned = 0;
  const dialogs = createDialogs({
    async *iterDialogs() {
      for (let i = 1; i <= 100; i++) {
        scanned++;
        yield dialog(user(i, { bot: true }));
      }
      for (let i = 1; i <= 40; i++) {
        scanned++;
        yield dialog(user(i));
      }
      yield dialog(user(40));
      yield dialog(user(41, { firstName: 'Мира' }));
    },
  });
  assert.equal(scanned, 0);
  const first = dialogs.more();
  assert.equal(dialogs.more(), first);
  assert.deepEqual(await first, { items: [], done: false });
  assert.equal(scanned, 100);
  const second = await dialogs.more();
  assert.equal(second.items.length, 40);
  assert.equal(second.done, false);
  assert.equal(scanned, 140);
  assert.deepEqual(await dialogs.more(), { items: [{ title: 'Мира', type: 'personal' }], done: true });
  assert.deepEqual(await dialogs.more(), { items: [], done: true });
});

test('dialogs: real mtcute iterators over a mock transport include the archive and read only a registered choice', async () => {
  const profile = user(11).raw;
  const peer = { _: 'peerUser', userId: 11 };
  const requests = [];
  // The fake call method is the entire transport. Nothing connects to Telegram.
  const mock = {
    async call(request) {
      requests.push(request);
      if (request._ === 'messages.getDialogs') {
        assert.equal(request.folderId, undefined);
        const archived = { _: 'dialog', peer, pinned: true, folderId: 1, topMessage: 7 };
        return {
          _: 'messages.dialogs', users: [profile], chats: [], messages: [],
          dialogs: request.offsetId === 0 ? [archived] : [],
        };
      }
      assert.equal(request._, 'messages.getHistory');
      assert.equal(request.peer.userId, 11);
      assert.equal(request.offsetId, 0);
      assert.equal(request.offsetDate, new Date(2025, 0, 1).getTime() / 1000);
      const start = new Date(2024, 0, 1).getTime() / 1000;
      return {
        _: 'messages.messages', users: [profile], chats: [],
        messages: [
          { _: 'message', id: 7, peerId: peer, message: 'Да', date: start },
          { _: 'message', id: 6, peerId: peer, message: 'Нет', date: start - 1 },
        ],
      };
    },
  };
  const client = {
    iterDialogs: (params) => iterDialogs(mock, params),
    iterHistory: (peer, params) => iterHistory(mock, peer, params),
  };
  const dialogs = createDialogs(client);
  const { items: [item] } = await dialogs.more();
  assert.deepEqual(item, { title: 'Ким', type: 'personal' });
  await assert.rejects(dialogs.read({ ...item }, 2024), { code: 'invalid_chat' });
  await assert.rejects(createDialogs(client).read(item, 2024), { code: 'invalid_chat' });
  await assert.rejects(dialogs.read(item, '2024'), { code: 'invalid_year' });
  assert.deepEqual(requests.map((r) => r._), ['messages.getDialogs', 'messages.getDialogs']);
  const progress = [];
  const chat = await dialogs.read(item, 2024, (p) => progress.push(p));
  assert.equal(chat.title, 'Ким');
  assert.equal(chat.type, 'personal');
  assert.deepEqual(chat.messages.map(({ text }) => text), ['Да']);
  assert.deepEqual(progress.at(-1), { scanned: 1, count: 1 });
  assert.equal(requests.length, 3);
});

test('dialogs: abort invalidates a choice and stops pagination, including a request in flight', async () => {
  const controller = new AbortController();
  const dialogs = createDialogs({
    async *iterDialogs() { yield dialog(user(2)); },
    iterHistory() { assert.fail('read after abort'); },
  }, controller.signal);
  const { items: [item] } = await dialogs.more();
  controller.abort();
  await assert.rejects(dialogs.read(item, 2024), { name: 'AbortError' });
  await assert.rejects(dialogs.more(), { name: 'AbortError' });

  const second = new AbortController();
  const pending = createDialogs({
    async *iterDialogs() {
      second.abort();
      yield dialog(user(2));
      assert.fail('pagination after abort');
    },
  }, second.signal);
  await assert.rejects(pending.more(), { name: 'AbortError' });
});

test('dialogs: failures while listing or reading are passed through to the caller', async () => {
  const error = new Error('synthetic');
  const broken = createDialogs({ async *iterDialogs() { throw error; } });
  await assert.rejects(broken.more(), (caught) => caught === error);
  const dialogs = createDialogs({
    async *iterDialogs() { yield dialog(group(1)); },
    async *iterHistory() { throw error; },
  });
  const { items: [item] } = await dialogs.more();
  await assert.rejects(dialogs.read(item, 2024), (caught) => caught === error);
});
