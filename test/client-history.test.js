import test from 'node:test';
import assert from 'node:assert/strict';
import { Message, PeersIndex } from '@mtcute/core';
import { collectYear } from '../src/client/history.js';
import { analyze, yearCounts } from '../src/core/analyze.js';
import { localEpoch } from '../src/core/time.js';

// Use the library's real getters over synthetic records, without a Telegram client.
const me = 5_000_000_001, friend = 5_000_000_002;
const user = (userId) => ({ _: 'peerUser', userId });
const peers = PeersIndex.from({
  users: [
    { _: 'user', id: me, firstName: 'Аня', lastName: 'А.', self: true },
    { _: 'user', id: friend, firstName: 'Аня', lastName: 'А.' },
    { _: 'userEmpty', id: 3 },
  ],
  chats: [{ _: 'chat', id: 5, title: 'Клуб' }],
});
const seconds = (...fields) => new Date(...fields).getTime() / 1000;
const date = seconds(2024, 1, 29, 23, 30);
const message = (id, fields = {}) => new Message({
  _: 'message', id, date, message: 'Привет', peerId: user(friend), ...fields,
}, peers);
const options = { year: 2024, title: 'Диалог', type: 'personal' };
const collect = (messages, params) => collectYear({ ...options, messages, ...params });

test('history: uses the local calendar, closes at the old boundary and skips service records', async () => {
  const start = seconds(2024, 0, 1);
  const end = seconds(2025, 0, 1);
  let closed = false;
  async function* history() {
    try {
      yield message(6, { date: end, fromId: user(3) });
      yield message(5, { date: end - 1 });
      yield message(4, { _: 'messageService', fromId: user(3) });
      yield message(3, { fromId: user(me), out: true });
      yield message(2, { date: start });
      yield message(1, { _: 'messageService', date: start - 1 });
      assert.fail('requested another page before the selected year');
    } finally {
      closed = true;
    }
  }
  const chat = await collect(history());
  assert.ok(closed);
  assert.equal(chat.platform, 'telegram');
  assert.equal(chat.title, options.title);
  assert.equal(chat.type, 'personal');
  assert.equal(chat.service, 1);
  assert.deepEqual(chat.warnings, []);
  assert.deepEqual(chat.messages.map(({ t }) => t), [
    localEpoch(2024, 1, 1), localEpoch(2024, 2, 29, 23, 30), localEpoch(2024, 12, 31, 23, 59, 59),
  ]);
  assert.deepEqual(yearCounts(chat).map(({ y, n }) => [y, n]), [[2024, 3]]);
  assert.equal(chat.participants.length, 2);
  assert.deepEqual(chat.messages.map(({ from }) => chat.participants[from].id), [friend, me, friend].map(String));
  assert.ok(chat.participants.every((p) => p.name === 'Аня А.'));
});

test('history: deduplicates page boundaries and orders simultaneous messages by message ID', async () => {
  const chat = await collect([
    message(4, { fromId: user(3) }), message(3, { fromId: user(4) }),
    message(3, { message: 'дубликат' }), message(2, { fromId: { _: 'peerChat', chatId: 5 } }),
  ], { type: 'group' });
  assert.equal(chat.type, 'group');
  assert.deepEqual(chat.messages.map(({ id }) => id), [2, 3, 4]);
  assert.deepEqual(chat.messages.map(({ from }) => chat.participants[from]), [
    { id: '-5', name: 'Клуб' }, { id: '4', name: 'Deleted Account' }, { id: '3', name: 'Deleted Account' },
  ]);
});

test('history: keeps only local reply IDs, hidden links, edit marks and aggregate reactions', async () => {
  const reply = (fields) => ({ _: 'messageReplyHeader', replyToMsgId: 1, ...fields });
  const chat = await collect([
    message(5, { replyTo: reply({ forumTopic: true }) }),
    message(4, { replyTo: reply({ replyFrom: { fromName: 'Третий' } }) }),
    message(3, { fwdFrom: { fromName: 'Третий' }, editDate: date, editHide: true }),
    message(2, {
      replyTo: reply({}), editDate: date,
      entities: [{ _: 'messageEntityTextUrl', offset: 0, length: 6, url: 'https://example.org/' }],
      reactions: { results: [
        { count: 2, reaction: { _: 'reactionEmoji', emoticon: '👋' } },
        { count: 1, reaction: { _: 'reactionCustomEmoji', documentId: { low: 7, high: 0 } } },
        { count: 1, reaction: { _: 'reactionPaid' } },
      ] },
    }),
    message(1),
  ]);
  const [, local, forwarded, external, topic] = chat.messages;
  assert.equal(local.replyTo, 1);
  assert.equal(local.edited, true);
  assert.deepEqual(local.urls, ['https://example.org/']);
  assert.deepEqual(local.reactions, [{ e: '👋', n: 2 }, { e: '', n: 1 }, { e: '⭐', n: 1 }]);
  assert.equal(forwarded.fwd, true);
  assert.equal(forwarded.edited, undefined);
  assert.equal(external.replyTo, undefined);
  assert.equal(topic.replyTo, undefined);
  assert.equal(chat.participants.length, 1);
  const { totals } = analyze(chat);
  assert.equal(totals.forwarded, 1);
  assert.equal(totals.words, 4);
  assert.equal(totals.reactions, 4);
  assert.equal(totals.links, 1);
});

test('history: media are captions and metadata only, without files, locations or contacts', async () => {
  const doc = (...attributes) => ({ _: 'messageMediaDocument', document: { _: 'document', attributes } });
  const media = [
    doc({ _: 'documentAttributeAudio', voice: true, duration: 7 }),
    doc({ _: 'documentAttributeAudio', duration: 75 }),
    doc({ _: 'documentAttributeVideo', duration: 8, roundMessage: true }),
    doc({ _: 'documentAttributeVideo', duration: 9 }),
    doc({ _: 'documentAttributeVideo' }, { _: 'documentAttributeAnimated' }),
    doc({ _: 'documentAttributeSticker', alt: '🎈' }),
    doc({ _: 'documentAttributeFilename', fileName: 'hidden.file' }),
    { _: 'messageMediaPhoto', photo: { _: 'photo', sizes: [{ _: 'photoSize', size: 20 }] } },
    { _: 'messageMediaGeo', geo: { _: 'geoPoint', lat: 2.7, long: 3.5 } },
    { _: 'messageMediaContact', phoneNumber: '00000' },
    { _: 'messageMediaWebPage', webpage: { _: 'webPage' } },
  ];
  const chat = await collect(media.map((media, i) => message(i + 1, { media })).reverse());
  assert.deepEqual(chat.messages.map((m) => m.kind),
    ['voice', 'audio', 'round', 'video', 'gif', 'sticker', 'file', 'photo', 'location', 'contact', 'text']);
  assert.deepEqual(chat.messages.slice(0, 4).map((m) => m.dur), [7, 75, 8, 9]);
  assert.equal(chat.messages[5].emoji, '🎈');
  assert.ok(chat.messages.every((m) => m.text === 'Привет'));
  assert.doesNotMatch(JSON.stringify(chat), /hidden.file|00000"|geoPoint|fileReference|_peers|raw|attributes/);
});

test('history: progress reports counts only, empty and service-only years remain empty', async () => {
  const progress = [];
  const chat = await collect(Array.from({ length: 102 }, (_, i) => message(102 - i, { _: 'messageService' })),
    { onProgress: (p) => progress.push(p) });
  assert.deepEqual(progress, [{ scanned: 0, count: 0 }, { scanned: 100, count: 0 }, { scanned: 102, count: 0 }]);
  assert.equal(chat.service, 102);
  assert.deepEqual(chat.participants, []);
  assert.deepEqual(chat.messages, []);
  assert.deepEqual((await collect([])).messages, []);
});

test('history: cancellation stops the iterator and transport errors are preserved', async () => {
  const controller = new AbortController();
  const { signal } = controller;
  let closed = false;
  async function* history() {
    try {
      for (let id = 100; id; id--) yield message(id);
      assert.fail('another request after abort');
    } finally {
      closed = true;
    }
  }
  await assert.rejects(collect(history(), { signal, onProgress: ({ count }) => count && controller.abort() }), { name: 'AbortError' });
  assert.ok(closed);
  await assert.rejects(collect({ get [Symbol.asyncIterator]() { assert.fail(); } }, { signal }), { name: 'AbortError' });
  const failure = new Error('synthetic');
  async function* broken() { yield message(1); throw failure; }
  await assert.rejects(collect(broken()), (error) => error === failure);
});

test('history: excessive text raises a clear error instead of returning partial statistics', async () => {
  const body = 'a'.repeat(4000);
  async function* history() {
    for (let id = 3001; id; id--) yield message(id, { message: body });
  }
  await assert.rejects(collect(history()), { code: 'history_too_large' });
  await assert.rejects(collect([], { year: NaN }), { code: 'invalid_year' });
  await assert.rejects(collect([], { type: 'channel' }), { code: 'invalid_chat' });
});

test('history: short messages and custom reactions have limits independent of text length', async () => {
  const empty = { date: new Date(date * 1000), sender: { id: me, displayName: 'Ким' }, text: '' };
  async function* many(n, fields) {
    for (let id = n; id; id--) yield { ...empty, id, ...fields };
  }
  await assert.rejects(collect(many(150_001)), { code: 'history_too_large' });
  const reactions = Array.from({ length: 50 }, (_, low) => ({ count: 1, emoji: { low, high: 0 } }));
  await assert.rejects(collect(many(10_001, { reactions: { reactions } })), { code: 'history_too_large' });
});
