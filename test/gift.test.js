import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giftHtml } from '../src/gift/html.js';
import { makeI18n } from '../src/i18n/index.js';
import { analyze } from '../src/core/analyze.js';
import { DAY, localEpoch } from '../src/core/time.js';

const start = localEpoch(2026, 12, 30, 21);
const chat = {
  title: 'Secret group',
  platform: 'telegram',
  type: 'personal',
  participants: [{ id: 'Alice_ID', name: 'AliceName' }, { id: 'Bob_ID', name: 'BobName' }],
  messages: [0, 40, 100, DAY / 1000].map((s, i) => ({
    from: i === 1 ? 0 : 1,
    t: start + s * 1000,
    text: 'RareTestWord 🔖 https://secret.invalid/memo',
    kind: 'text',
    id: 'SensitiveID' + i,
    reactions: [{ n: 1, e: '📎' }],
  })),
};
const stats = analyze(chat);
const gift = opts => giftHtml({ L: makeI18n('ru'), year: 2026, stats, ...opts });

test('gift never includes private text, participant info, URLs, emoji or raw analytics by default', () => {
  // A mistakenly supplied title still requires an opt-in to show names.
  const html = gift({ title: chat.title });
  assert.doesNotMatch(html, /secret|sensitive|alicename|bobname|Alice_ID|Bob_ID|rarestestword|🔖|📎|firstMessage|topWords|medianReply|timeline/i);
  assert.match(html, /Участник 1/);
  assert.match(html, /Участник 2/);
  assert.match(html, /75%/);
  assert.match(html, /25%/);
  assert.match(html, /40 сек/);
  assert.match(html, /1 мин/);
  assert.match(html, /21:00/);
  assert.match(html, />2<\/strong><p class="unit">дня подряд/);
});

test('HTML is standalone, navigable without script, and labelled with the selected period throughout', () => {
  const html = gift();
  assert.doesNotMatch(html, /<(?:script|img|object|embed|iframe|form|base|link)\b|\bsrc=|https?:\/\//i);
  assert.match(html, /script-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.equal((html.match(/<section /g) || []).length, 6);
  assert.equal((html.match(/class="period">2026</g) || []).length, 6);
  const targets = new Set([...html.matchAll(/<section [^>]+ id="([^"]+)"/g)].map(m => m[1]));
  assert.equal(targets.size, 6);
  const links = [...html.matchAll(/href="([^"]+)"/g)];
  assert.equal(links.length, 42);
  for (const [, href] of links) assert.ok(href.startsWith('#') && targets.has(href.slice(1)));
});

test('only explicitly requested display names and title can appear, correctly escaped and ordered by rank', () => {
  const names = i => ['AliceName', 'BobName <img src=x> & "hello"'][i];
  const html = gift({ names, title: 'Our <script>alert(1)</script> chat' });
  assert.match(html, /Our &lt;script&gt;alert\(1\)&lt;\/script&gt; chat/);
  assert.match(html, /BobName &lt;img src=x&gt; &amp; &quot;hello&quot;/);
  assert.ok(html.indexOf('BobName') < html.indexOf('AliceName'));
  assert.doesNotMatch(html, /<img|<script|Secret group|Alice_ID|Bob_ID|RareTestWord|🔖|📎|secret\.invalid/i);
  const long = gift({ names: () => 'Д'.repeat(5000), title: 'Z'.repeat(5000) });
  assert.doesNotMatch(long, /Д{50}|Z{50}/);
});

test('even a one-message or empty chat does not invent a response time or produce undefined values', () => {
  for (const n of [0, 1]) {
    const subset = analyze({ ...chat, messages: chat.messages.slice(0, n) });
    const html = gift({ stats: subset, year: null, L: makeI18n('en') });
    assert.match(html, /lang="en"/);
    assert.equal((html.match(/class="period">All time</g) || []).length, 6);
    assert.match(html, /No replies within six hours/);
    assert.doesNotMatch(html, /NaN|undefined|Infinity|<script|secret|Участник/i);
    if (n) {
      assert.match(html, /100%/);
      assert.match(html, /<p class="unit">message<\/p>/);
    }
  }
});

test('groups keep the top five shares, fold the tail and leave inactive names out', () => {
  const group = {
    ...chat,
    participants: Array.from({ length: 11 }, (_, i) => ({ name: 'Member' + i })),
    messages: Array.from({ length: 10 }, (_, i) => ({ from: i, kind: 'photo', text: '', t: start + i * 1000 })),
  };
  const html = gift({ stats: analyze(group), names: i => group.participants[i].name });
  assert.match(html, /Остальные<\/bdi><small>5<\/small><b>50%/);
  assert.match(html, /Member4/);
  assert.doesNotMatch(html, /Member10/);
  assert.match(html, /10<\/b>фото/);
});
