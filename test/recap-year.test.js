import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, defaultRange, recapYear, yearCounts } from '../src/core/analyze.js';
import { demoChat } from '../src/core/demo.js';
import { localEpoch, parts, yearRange } from '../src/core/time.js';
import { makeI18n } from '../src/i18n/index.js';
import { buildSlides, FINAL } from '../src/story/slides.js';

const december = new Date(2026, 11, 31, 23, 59, 59);
const chatWith = (...timestamps) => ({
  participants: [{ name: 'A' }], title: 'Test', platform: 'telegram', type: 'personal',
  messages: timestamps.map((t) => ({ t, kind: 'text', from: 0, text: 'a' })),
});

test('one message, 299 and 300 all open the latest year, including its last millisecond', () => {
  for (const n of [1, 299, 300]) {
    const chat = chatWith(
      ...Array(400).fill(localEpoch(2025, 6, 1)),
      ...Array(n - 1).fill(localEpoch(2026, 1, 1)),
      localEpoch(2027, 1, 1) - 1
    );
    const range = defaultRange(chat, { now: december });
    assert.deepEqual(range, { year: 2026, ...yearRange(2026) });
    assert.equal(analyze(chat, range).totals.messages, n);
    assert.equal(analyze(chat).totals.messages, 400 + n);
  }
});

test('New Year keeps the previous recap through February, without truncating older archives', () => {
  const chat = chatWith(localEpoch(2026, 12, 31), localEpoch(2027, 1, 1));
  for (const [now, expected] of [[new Date(2027, 0, 1), 2026], [new Date(2027, 1, 28), 2026], [new Date(2027, 2, 1), 2027]]) {
    assert.equal(recapYear(yearCounts(chat), now), expected);
    const range = defaultRange(chat, { now });
    assert.equal(range.year, expected);
    assert.equal(analyze(chat, range).totals.messages, 1);
  }
  const old = chatWith(localEpoch(2019, 12, 31), localEpoch(2020, 2, 29));
  assert.equal(defaultRange(old, { now: december }).year, 2020);
  const gap = chatWith(localEpoch(2024, 9, 5), localEpoch(2027, 1, 2));
  assert.equal(defaultRange(gap, { now: new Date(2027, 0, 3) }).year, 2027);
  assert.equal(defaultRange(chatWith()).year, null);
});

test('every story card paints and announces its period in both languages', () => {
  for (const lang of ['ru', 'en']) {
    const chat = demoChat(lang);
    assert.equal(parts(chat.messages.at(-1).t).mo, 12);
    const L = makeI18n(lang);
    const env = { L, title: chat.title, nameOf: (idx) => chat.participants[idx].name, site: '' };
    const yearly = analyze(chat, yearRange(2026));
    const all = analyze({ ...chat, messages: [{ ...chat.messages[0], t: localEpoch(2025, 12, 1) }, ...chat.messages] });
    for (const [stats, tag] of [[yearly, L.t('story.tagYear', { y: 2026 })], [all, L.t('story.tagAll', { years: '2025–2026' })]]) {
      const slides = buildSlides(stats, env);
      assert.equal(slides.length, 12);
      for (const slide of slides) {
        const painted = [];
        const canvas = new Proxy({
          measureText: (s) => ({ width: String(s).length * 18 }),
          fillText: (s) => painted.push(s),
        }, { get: (target, key) => target[key] ?? (() => {}) });
        slide.draw(canvas, FINAL);
        assert.ok(painted.includes(tag), slide.id);
        assert.ok(slide.label.includes(tag), slide.id);
      }
    }
  }
});
