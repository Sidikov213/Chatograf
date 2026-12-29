import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeCard, decodeCard } from '../src/gift/card-link.js';
import { createSnippetCollection } from '../src/core/snippet.js';

test('links for excerpts only carry the five numbers and the emoji visible on the postcard', async () => {
  const c = createSnippetCollection();
  await c.add('PrivateSpeaker:\nClementine clementine?\n\nOtherSpeaker:\n🤗🤗👩‍👩‍👧‍👦😂❤️ https://example.invalid');
  await c.add('Встреча в пятницу? ❤️');
  const stats = c.summary();
  const code = encodeCard(stats);
  assert.match(code, /^[\w-]{1,400}$/);
  const {words, emoji, laughs, questions, fragments, topEmoji} = stats;
  assert.deepEqual(decodeCard(code), {words, emoji, laughs, questions, fragments, topEmoji:topEmoji.slice(0,3)});
  assert.doesNotMatch(Buffer.from(code, 'base64url').toString(), /Speaker|Clementine|example|Встреча/i);
  assert.equal(encodeCard({...stats, topEmoji:[{label:'Secret',count:1}]}), null);
});

test('empty, truncated, ill-typed and inconsistent card links fail closed', () => {
  const pack = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  for (const bad of [null, 1, {}, [], '', '#foo', 'A'.repeat(401), 'W10', '%%%', 'abcd']) {
    assert.equal(decodeCard(bad),null);
  }
  for (const bad of [[1], [1,1,1,0,0,0,[], 'extra'], [1,25,2,0,0,0,[]],
    [1,1,2,-1,0,0,[]], [1,1,1e9,0,0,0,[]], [1,1,'4',0,0,0,[]], [1,1,0,0,0,0,[]],
    [1,1,2,0,3,0,[]],[1,1,0,1,0,0,[['😁',2]]],[1,1,1,1,0,0,[['😀<script>',1]]],
    [1,1,3,1,0,0,'🥐'],[1,1,1,1,0,0,[[{},1]]]]) {
    assert.equal(decodeCard(pack(bad)),null);
  }
});
