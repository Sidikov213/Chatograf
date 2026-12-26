import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleDialogs } from '../src/client/sample.js';
import { demoChat } from '../src/core/demo.js';
import { localEpoch, parts } from '../src/core/time.js';

for (const lang of ['ru', 'en']) {
  test(`sample picker returns four distinct, self-contained histories (${lang})`, async () => {
    const source = sampleDialogs(lang);
    const { items, done } = await source.more();
    assert.equal(done, true);
    assert.deepEqual(await source.more(), { items: [], done: true });
    assert.deepEqual(items.map(item => item.type), ['group', 'personal', 'group', 'personal']);
    assert.deepEqual(items.map(item => item.title), lang === 'ru'
      ? ['Шашлыки и дедлайны', 'Аня', 'Планы на выходные', 'Тимур']
      : ['Pizza & Deadlines', 'Emma', 'Weekend plans', 'Tim']);

    const sizes = new Set();
    for (const item of items) {
      assert.deepEqual(Object.keys(item).sort(), ['title', 'type']);
      const progress = [];
      const chat = await source.read(item, 2014, value => progress.push(value));
      const count = chat.messages.length;
      assert.equal(chat.platform, 'demo');
      assert.equal(chat.title, item.title);
      assert.equal(chat.type, item.type);
      assert.deepEqual(progress[0], { count: 0, scanned: 0 });
      assert.deepEqual(progress.at(-1), { count, scanned: count });
      assert.ok(count > 0);
      sizes.add(count);
      if (item === items[0]) assert.deepEqual(chat, demoChat(lang, { year: 2014 }));
      if (item.type === 'personal') {
        assert.deepEqual(chat.participants.map(p => p.name), [lang === 'ru' ? 'Катя' : 'Kate', item.title]);
      } else {
        assert.ok(chat.participants.length > 2);
      }

      const seen = new Set();
      const senders = new Set();
      let prev = 0, replies = 0, reactions = 0;
      for (const message of chat.messages) {
        assert.equal(parts(message.t).y, 2014);
        assert.ok(message.t >= prev);
        prev = message.t;
        assert.ok(chat.participants[message.from]);
        senders.add(message.from);
        if (message.replyTo != null) {
          assert.ok(seen.has(message.replyTo));
          replies++;
        }
        seen.add(message.id);
        for (const reaction of message.reactions ?? []) {
          assert.ok(reaction.n > 0);
          assert.equal(reaction.n, reaction.by.length);
          assert.equal(reaction.n, new Set(reaction.by).size);
          for (const id of reaction.by) {
            assert.ok(chat.participants[id]);
            assert.notEqual(id, message.from);
          }
          reactions++;
        }
      }
      assert.equal(seen.size, count);
      assert.equal(senders.size, chat.participants.length);
      assert.ok(replies > 0 && reactions > 0);
    }
    assert.equal(sizes.size, 4);
  });
}

test('sample bounds use the local year and cut off at the current second', async t => {
  t.mock.method(Date, 'now', () => new Date(2025, 2, 14, 11, 45, 7).getTime());
  const source = sampleDialogs('en');
  const { items } = await source.more();
  for (const year of [2013, 2026, 2024.5, '2025', NaN]) {
    await assert.rejects(source.read(items[0], year), { code: 'invalid_year' });
  }
  await assert.rejects(source.read({ ...items[0], type: 'personal' }, 2025), { code: 'invalid_chat' });
  const chat = await source.read(items[0], 2025);
  const latest = chat.messages.at(-1).t;
  assert.ok(latest >= localEpoch(2025, 3, 14));
  assert.ok(latest <= localEpoch(2025, 3, 14, 11, 45, 7));
});

test('sample reads honour cancellation before, during and after progress', async () => {
  const aborted = { name: 'AbortError' };
  const controller = new AbortController();
  const source = sampleDialogs('ru', controller.signal);
  const { items } = await source.more();
  const pending = source.read(items[0], 2014);
  controller.abort();
  await assert.rejects(pending, aborted);
  await assert.rejects(source.more(), aborted);
  await assert.rejects(source.read(items[1], 2014), aborted);

  const another = new AbortController();
  const fresh = sampleDialogs('ru', another.signal);
  await assert.rejects(fresh.read(items[0], 2014, ({ count }) => {
    if (count) another.abort();
  }), aborted);
});
