import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/core/analyze.js';
import { demoChat } from '../src/core/demo.js';
import { localEpoch } from '../src/core/time.js';
import { makeI18n } from '../src/i18n/index.js';
import { giftHtml } from '../src/gift/html.js';
import { decodeGift, encodeGift } from '../src/gift/link.js';

function group(gaps) {
  let t = localEpoch(2026, 1, 1);
  return analyze({
    title: 'Private chat',
    participants: gaps.map((_, i) => ({ id: 'secret' + i, name: 'Private name ' + i })),
    messages: gaps.map((gap, from) => ({ from, t: t += gap, text: 'Confidential 🔖', kind: 'photo' })),
  });
}

function roundTrip(stats, year) {
  const code = encodeGift(stats, year);
  assert.match(code, /^[A-Za-z0-9_-]{1,220}$/);
  const decoded = decodeGift(code);
  assert.equal(decoded.year, year);
  assert.equal(encodeGift(decoded.stats, decoded.year), code);
  for (const lang of ['ru', 'en']) {
    const L = makeI18n(lang);
    const original = giftHtml({ stats, year, L });
    const restored = giftHtml({ ...decoded, L, names: () => assert.fail('requested a name'), title: 'Private chat' });
    assert.equal(restored, original);
  }
  return decoded.stats;
}

test('links reproduce all six anonymous scenes in both languages', () => {
  roundTrip(analyze(demoChat()), 2026);
  for (let count = 0; count <= 7; count++) roundTrip(group(Array(count).fill(1000)), null);
});

test('only visible numbers enter a v1 link, even when private details are present', () => {
  const stats = group([0, 1700]);
  const code = encodeGift(stats, null);
  assert.deepEqual([...Buffer.from(code, 'base64url')], [
    1, 0, 1, 1, 2, 2, 2, 2, 1, // version, year, active days, streak, words, emoji, photos, people, replies
    2, ...Array(23).fill(0), // hours
    1, 1, 1, 2, // two equal shares, second participant replied in two seconds
  ]);
  stats.chat.title = 'New title';
  stats.records.firstMessage.text = 'Different private text';
  stats.people[1].idx = 987654;
  stats.people[1].name = 'New name';
  stats.range.firstT = 1;
  stats.session = 'unrelated secret';
  assert.equal(encodeGift(stats, null), code);
});

test('fastest replies preserve anonymous ranks beyond the first five and ties before rounding', () => {
  const stats = roundTrip(group([0, 5000, 5000, 5000, 5000, 0, 1400, 1200, 1200]), 2026);
  assert.deepEqual(stats.roster, {
    count: 9, shares: [1, 1, 1, 1, 1], more: true,
    responses: [{ i: 5, seconds: 0 }, { i: 7, seconds: 1 }, { i: 8, seconds: 1 }, { i: 6, seconds: 1 }],
  });
});

const link = bytes => Buffer.from(bytes).toString('base64url');

test('large ranks keep a bounded roster, even for an untrusted link', () => {
  const million = [0xc0, 0x84, 0x3d];
  const code = link([
    1, 0, 1, 1, 0, 0, 0, ...million, 1, ...million, ...Array(23).fill(0),
    1, 1, 1, 1, 1, 0xbf, 0x84, 0x3d, 2,
  ]);
  const { stats } = decodeGift(code);
  assert.equal(stats.people, undefined);
  assert.equal(stats.roster.count, 1000000);
  assert.equal(stats.roster.shares.length, 5);
  assert.deepEqual(stats.roster.responses, [{ i: 999999, seconds: 2 }]);
  assert.match(giftHtml({ stats, L: makeI18n('en') }), /Person 1000000/);
});

test('malformed, unsupported, oversized and inconsistent gifts are rejected without throwing', () => {
  const valid = [...Buffer.from(encodeGift(group([0, 1000, 2000]), null), 'base64url')];
  const code = link(valid);
  for (const bad of [null, 123, [], {}, '', 'A', 'A'.repeat(281), code + '=', '#' + code,
    code + '\n', code.slice(1), link(valid.slice(0, -1)), link([...valid, 0]), link([...valid, 128]),
    link([129, 0, ...valid.slice(1)]), link([255, 255, 255, 255, 255, 1, ...valid.slice(1)]),
    link([...valid.slice(0, -1), 255, 255, 1]), link(Array(48).fill(1))]) {
    assert.equal(decodeGift(bad), null);
  }
  // Version, year, days, streak, photos, participants, replies, hours, shares, ranks, seconds.
  for (const [index, n] of [[0, 2], [1, 1], [2, 4], [3, 2], [6, 4], [7, 0], [8, 6], [9, 2],
    [33, 2], [34, 0], [36, 3], [38, 1], [39, 0]]) {
    const invalid = valid.slice();
    invalid[index] = n;
    assert.equal(decodeGift(link(invalid)), null);
  }
  assert.equal(encodeGift(null, null), null);
  assert.equal(encodeGift(group([0]), '2026'), null);
  assert.equal(encodeGift({ ...group([0]), hours: Array(25).fill(1) }, 2026), null);
});
