import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSnippet, MAX_PASTE} from '../src/core/snippet.js';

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
