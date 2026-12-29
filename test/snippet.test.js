import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSnippet, createSnippetCollection, MAX_FRAGMENTS, MAX_PASTE, MAX_TOTAL_PASTE} from '../src/core/snippet.js';

test('Android groups adjacent text by speaker without inventing timestamps or message boundaries', () => {
  const x = analyzeSnippet('Маша ❤️:\r\nУра, пицца! 😂\r\n\r\nКто там?\r\n\r\nДэн:\r\nПицца! ахах 🍕🍕\r\n\r\nМаша ❤️:\r\nУра');
  assert.equal(x.words, 7);
  assert.equal(x.emoji, 3);
  assert.equal(x.laughs, 2);
  assert.equal(x.questions, 1);
  assert.equal(x.participants, 2);
  assert.deepEqual(x.senders, [{label:'Маша ❤️',count:5},{label:'Дэн',count:2}]);
  assert.equal(x.range, null);
  assert.equal(x.messages, null);
  assert.deepEqual(x.topWords, [{label:'ура',count:2},{label:'пицца',count:2}]);
  assert.equal(x.topEmoji[0].count, 2);
});

test('one Android speaker with several paragraphs is counted once', () => {
  const x=analyzeSnippet('Mary Jane:\nOne\n\ntwo\nthree\n\nfour!');
  assert.deepEqual(x.senders, [{label:'Mary Jane',count:4}]);
  assert.equal(x.messages, null);
});

test('no names or dates are inferred from plain text, numbers, links or emoji', () => {
  const text='First line\nsecond line\n\nhttps://example.invalid/path?q=foo 👍🏽👍🏻 👩‍👩‍👦‍👦';
  const x = analyzeSnippet(text);
  assert.equal(x.words, 4);
  assert.equal(x.emoji, 3);
  assert.equal(x.topEmoji[0].count, 2);
  assert.equal(x.questions,0);
  assert.deepEqual(x.senders, []);
  assert.equal(x.range, null);
  assert(!JSON.stringify(x).includes('example.invalid'));
  assert(!JSON.stringify(x).includes('First line'));
  assert.equal(analyzeSnippet('🧙‍♀️🧙‍♀️').emoji, 2);
});

test('dates and counts shown only for complete sequences of dated messages', () => {
  for (const text of [
    'Alex, [26 дек. 2026 г. в 14:02]\nМороженое?\n\nИра, [26 дек. 2026 г. в 14:05]\nМороженое!',
    '[26.12.2026 14:02] Alex: Мороженое?\n[26.12.2026 14:05] Ира: Мороженое!',
    '[14:02, 26.12.2026] Alex: Мороженое?\n[14:05, 26.12.2026] Ира: Мороженое!',
  ]) {
    const x = analyzeSnippet(text);
    assert.equal(x.messages, 2);
    assert.equal(x.range[1] - x.range[0], 180000);
    assert.equal(x.words, 2);
    assert.equal(x.questions, 1);
    assert.deepEqual(x.topWords,[{label:'мороженое',count:2}]);
  }
});

test('invalid input, very large pastes and whitespace are rejected without truncation', () => {
  for (const s of [null, undefined, '\t', '', '.....', 'x'.repeat(MAX_PASTE+1)]) assert.equal(analyzeSnippet(s), null);
  assert.equal(analyzeSnippet('x'.repeat(MAX_PASTE)).words, 1);
});

const dated = (start, end) => `[26.12.2026 ${start}] Маша: Чай? 😂\n[26.12.2026 ${end}] Олег: Чай!`;
const android = 'Маша:\nКофе с молоком?\n\nОлег:\nАхах 😂';

test('one selection matches the existing report and exposes only summary stats in the list', async () => {
  for (const text of [dated('14:02', '14:05'), android, 'Secret phrase? 👍', '😂😂']) {
    const collection = createSnippetCollection();
    assert.equal(collection.summary(), null);
    assert.deepEqual(collection.list(), []);
    assert.equal(await collection.add(text), 'ok');
    const single = analyzeSnippet(text);
    assert.deepEqual(collection.summary(), {...single, fragments:1, partialAuthors:false, overlap:false});
    const {words, emoji, questions, laughs, range} = single;
    assert.deepEqual(collection.list(), [{words, emoji, questions, laughs, range}]);
    collection.remove(0);
    assert.equal(collection.summary(), null);
    assert.deepEqual(collection.list(), []);
  }
});

test('repeated words, emoji and speakers outside the individual top five can lead the combined result', async () => {
  const collection = createSnippetCollection();
  const selections = [
    ['pear peach plum melon grape', '🍐🍑🍏🍈🍇', '👍🏻'],
    ['cake pizza bread milk juice', '🍰🍕🍞🥛🧃', '👍🏾'],
    ['pencil chalk paint brush paper', '🖊📝🖍🖌📄', '👍'],
  ];
  for (const [words, icons, thumb] of selections) {
    const text = words.split(' ').map((word,i) => `${word}:\n${word} ${word} ${[...icons][i].repeat(2)}`)
      .concat('Ира:\nЁжик ' + thumb).join('\n\n');
    const single = analyzeSnippet(text);
    assert.equal(single.senders.length, 5);
    assert(!single.senders.some(entry => entry.label === 'Ира'));
    assert(!single.topEmoji.some(entry => entry.label === '👍'));
    assert(!single.topWords.some(entry => entry.label === 'ежик'));
    assert.equal(await collection.add(text), 'ok');
  }
  const result = collection.summary();
  assert.equal(result.words, 33);
  assert.equal(result.emoji, 33);
  assert.equal(result.fragments, 3);
  assert.equal(result.participants, 16);
  assert.equal(result.partialAuthors, false);
  assert.deepEqual(result.senders[0], {label:'Ира', count:3});
  assert.deepEqual(result.topEmoji[0], {label:'👍', count:3});
  assert.deepEqual(result.topWords[0], {label:'ежик', count:3});
  for (const items of [result.senders, result.topWords, result.topEmoji]) assert.equal(items.length, 5);
});

test('plain text never inherits speakers or dates from another selection', async () => {
  const collection = createSnippetCollection();
  await collection.add(dated('11:00', '11:20'));
  await collection.add(android);
  const named = collection.summary();
  assert.equal(named.messages, null);
  assert.equal(named.range, null);
  assert.equal(named.partialAuthors, false);
  assert.deepEqual(named.senders, [{label:'Маша', count:4}, {label:'Олег', count:2}]);
  await collection.add('Кофе? https://example.invalid/path?secret=123');
  const mixed = collection.summary();
  assert.equal(mixed.words, 7);
  assert.equal(mixed.emoji, 2);
  assert.equal(mixed.laughs, 3);
  assert.equal(mixed.questions, 3);
  assert.equal(mixed.partialAuthors, true);
  assert.equal(mixed.participants, 2);
  assert.deepEqual(mixed.senders, named.senders);
  assert.deepEqual(mixed.topWords, [{label:'чай', count:2}, {label:'кофе', count:2}]);
  assert(!JSON.stringify(mixed).includes('secret'));
  collection.remove(2);
  assert.deepEqual(collection.summary(), named);
  await collection.add('текст');
  collection.remove(0);
  collection.remove(0);
  await collection.add('Текст!');
  assert.equal(collection.summary().partialAuthors, false);
  assert.deepEqual(collection.summary().senders, []);
  assert.deepEqual(collection.summary().topWords, [{label:'текст', count:2}]);
});

test('combine dated ranges in any order and flag touching, nested and partial intersections only', async () => {
  const collection = createSnippetCollection();
  const late = dated('15:00', '15:30');
  const early = dated('10:45', '11:20');
  await collection.add(late);
  await collection.add(early);
  const baseline = collection.summary();
  assert.equal(baseline.messages, 4);
  assert.equal(baseline.overlap, false);
  assert.deepEqual(baseline.range, [analyzeSnippet(early).range[0], analyzeSnippet(late).range[1]]);
  for (const fragment of [dated('11:20','13:00'), dated('15:01','15:02'), dated('10:59','12:00')]) {
    assert.equal(await collection.add(fragment), 'ok');
    assert.equal(collection.summary().overlap, true);
    assert.equal(collection.summary().messages, 6);
    assert.deepEqual(collection.summary().range, baseline.range);
    await collection.add('текст');
    assert.equal(collection.summary().messages, null);
    assert.equal(collection.summary().range, null);
    assert.equal(collection.summary().overlap, true);
    collection.remove(2);
    assert.equal(collection.summary().overlap, false);
    collection.remove(2);
    assert.deepEqual(collection.summary(), baseline);
  }
});

test('duplicates ignore outside whitespace and line endings, and can be added after removal', async () => {
  const collection = createSnippetCollection();
  const simultaneous = [android, android.replaceAll('\n', '\r\n'), '🥝', 'груша?'];
  assert.deepEqual(await Promise.all(simultaneous.map(text => collection.add(text))), ['ok', 'duplicate', 'ok', 'ok']);
  assert.equal(await collection.add(' \t' + android.replaceAll('\n', '\r') + '\n '), 'duplicate');
  assert.deepEqual(collection.list().map(item => item.words), [4, 0, 1]);
  for (const index of [undefined, '1', 1.5, -1, 3]) collection.remove(index);
  assert.equal(collection.summary().fragments, 3);
  collection.remove(1);
  assert.deepEqual(collection.list().map(item => item.words), [4, 1]);
  assert.equal(await collection.add('🥝'), 'ok');
  assert.equal(await collection.add('груша!'), 'ok');
  assert.equal(await collection.add('Груша!'), 'ok');
  assert.deepEqual(collection.summary().topWords, [{label:'груша', count:3}]);
});

test('collections stay independent and callers cannot mutate stored statistics through snapshots', async () => {
  const first = createSnippetCollection(), second = createSnippetCollection();
  const source = dated('10:00', '11:00');
  assert.equal(await first.add(source), 'ok');
  assert.equal(await second.add(source), 'ok');
  const list = first.list(), summary = first.summary();
  list[0].range[1] = 0;
  list.pop();
  summary.range[0] = 0;
  summary.topWords[0].count = 0;
  summary.senders[0].label = 'someone';
  assert.deepEqual(first.list(), second.list());
  assert.deepEqual(first.summary(), second.summary());
  first.remove(0);
  assert.equal(second.summary().fragments, 1);
});

test('invalid input and overflows leave counts intact, and removal releases both limits', async () => {
  const collection = createSnippetCollection();
  for (const value of [null, undefined, {}, '', ' \r\n', '...', 'https://example.invalid/?x=1']) {
    assert.equal(await collection.add(value), 'invalid');
  }
  assert.equal(await collection.add('x'.repeat(MAX_PASTE + 1)), 'limit');
  assert.equal(collection.summary(), null);
  assert.equal(MAX_TOTAL_PASTE, 4 * MAX_PASTE);
  for (const char of 'abcd') assert.equal(await collection.add(char.repeat(MAX_PASTE)), 'ok');
  assert.equal(await collection.add('x'), 'limit');
  assert.equal(collection.summary().words, 4);
  collection.remove(1);
  assert.equal(await collection.add('x'.repeat(MAX_PASTE)), 'ok');

  const many = createSnippetCollection();
  assert.equal(MAX_FRAGMENTS, 24);
  for (let i = 0; i < MAX_FRAGMENTS; i++) assert.equal(await many.add('word ' + i), 'ok');
  assert.equal(await many.add('new'), 'limit');
  assert.equal(many.summary().fragments, MAX_FRAGMENTS);
  many.remove(0);
  assert.equal(await many.add('new'), 'ok');
});

test('duplicate detection still works when Web Crypto is absent or unavailable', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  try {
    for (const value of [undefined, {subtle: {digest: async () => { throw Error('unavailable'); }}}]) {
      Object.defineProperty(globalThis, 'crypto', {configurable:true, value});
      const collection = createSnippetCollection();
      assert.equal(await collection.add(android), 'ok');
      assert.equal(await collection.add(android + '\r\n'), 'duplicate');
      assert.equal(await collection.add(android.replace('?', '!')), 'ok');
    }
  } finally {
    if (original) Object.defineProperty(globalThis, 'crypto', original);
    else delete globalThis.crypto;
  }
});
