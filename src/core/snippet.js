// A clipboard selection is not an export. Keep the aggregate, never a fake timeline.
import { parsePaste } from './parse-paste.js';
import { RE_WORD, RE_LINK, normWord, isContentWord, isLaugh, findEmoji, emojiKey, emojiDisplay, LAUGH_EMOJI } from './text.js';

export const MAX_PASTE = 250000;
export const MAX_FRAGMENTS = 24;
export const MAX_TOTAL_PASTE = 1_000_000;

// Android joins adjacent messages with a blank line, adding "Name:\n" only
// when the speaker changes. Blank lines can also occur inside a message.
// Count words by speaker, never guess how many messages each person sent.
function untimed(text) {
  const blocks = text.split(/\n(?:[ \t]*\n)+/);
  const items = [];
  let speaker = '';
  for (const block of blocks) {
    const header = /^([^:\n]{1,80}):[ \t]*\n([^\s][\s\S]*)$/u.exec(block.trim());
    if (header) speaker = header[1].trim();
    if (!speaker) return null;
    items.push({ name: speaker, text: header ? header[2] : block });
  }
  return items.length >= 2 ? items : null;
}

function top(values, limit, display = String) {
  return [...values].sort((a,b) => b[1] - a[1]).slice(0, limit)
    .map(([key,count]) => ({label: display(key), count}));
}

function add(map, key, n = 1) {
  const previous = map.get(key);
  // Copy new labels so a substring cannot keep the entire clipboard string alive.
  if (previous === undefined) map.set([...key].join(''), n);
  else map.set(key, previous + n);
}

const normalize = value => value.replace(/\r\n?/g, '\n').trim();

function countSnippet(text) {
  if (!text) return null;
  const chat = parsePaste(text)?.chat;
  const parts = chat ? chat.messages.map(m => ({ name: chat.participants[m.from].name, text: m.text }))
    : untimed(text) || [{ text }];
  const authors = new Map(), vocab = new Map(), icons = new Map();
  let words = 0, emoji = 0, laughs = 0, questions = 0;
  for (const part of parts) {
    const body = part.text.replace(RE_LINK, ' ');
    const tokens = body.match(RE_WORD) || [];
    words += tokens.length;
    questions += body.match(/[?？]/gu)?.length || 0;
    if (part.name) add(authors, part.name, tokens.length);
    for (const token of tokens) {
      const w = normWord(token);
      if (isLaugh(w)) laughs++;
      else if (isContentWord(w) && !/\d/.test(w)) add(vocab, w);
    }
    for (const glyph of findEmoji(body)) {
      emoji++;
      const key = emojiKey(glyph);
      if (LAUGH_EMOJI.has(key)) laughs++;
      add(icons, key);
    }
  }
  if (!words && !emoji && !questions) return null;
  return {
    words, emoji, laughs, questions,
    messages: chat?.messages.length ?? null,
    range: chat ? [chat.messages[0].t, chat.messages[chat.messages.length - 1].t] : null,
    authors, vocab, icons,
  };
}

function report({words, emoji, laughs, questions, messages, range, authors, vocab, icons}) {
  return {
    words, emoji, laughs, questions, messages, range,
    participants: authors.size,
    senders: top(authors, 5),
    topWords: top(vocab, 5).filter(i => i.count > 1),
    topEmoji: top(icons, 5, emojiDisplay),
  };
}

export function analyzeSnippet(value) {
  if (typeof value !== 'string' || value.length > MAX_PASTE) return null;
  const counts = countSnippet(normalize(value));
  return counts && report(counts);
}

async function fingerprint(text) {
  if (globalThis.crypto?.subtle) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return new Uint8Array(digest).join('.');
    } catch { /* Some embedded browsers expose Web Crypto but disable digest. */ }
  }
  // Local duplicate hint for contexts without Web Crypto. Never used for security.
  let a = 0, b = 2166136261;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a, 31) + code | 0;
    b = Math.imul(b ^ code, 16777619);
  }
  return [text.length, a, b].join(':');
}

function summarize(fragments) {
  if (!fragments.length) return null;
  const totals = {
    words: 0, emoji: 0, laughs: 0, questions: 0,
    messages: 0, range: null,
    authors: new Map(), vocab: new Map(), icons: new Map(),
  };
  let named = 0, overlap = false;
  const ranges = [];
  for (const {counts} of fragments) {
    for (const key of ['words', 'emoji', 'laughs', 'questions']) totals[key] += counts[key];
    for (const key of ['authors', 'vocab', 'icons']) {
      const map = totals[key];
      for (const [label, n] of counts[key]) map.set(label, (map.get(label) || 0) + n);
    }
    if (counts.authors.size) named++;
    if (counts.range) {
      const [start, end] = counts.range;
      if (ranges.some(([a,b]) => a <= end && b >= start)) overlap = true;
      ranges.push(counts.range);
      totals.messages += counts.messages;
    }
  }
  // Only fully dated selections can support a combined timeline or message count.
  if (ranges.length === fragments.length) {
    totals.range = [Math.min(...ranges.map(r => r[0])), Math.max(...ranges.map(r => r[1]))];
  } else totals.messages = null;
  return {
    ...report(totals), fragments: fragments.length,
    partialAuthors: named > 0 && named < fragments.length, overlap,
  };
}

/** In-memory selections. Keep counts and a duplicate fingerprint only. */
export function createSnippetCollection() {
  const fragments = [];

  async function append(value) {
    if (typeof value !== 'string') return 'invalid';
    const size = value.length;
    if (size > MAX_PASTE) return 'limit';
    const text = normalize(value);
    if (!text) return 'invalid';
    const key = await fingerprint(text);
    if (fragments.some(f => f.key === key)) return 'duplicate';
    if (fragments.length >= MAX_FRAGMENTS ||
        fragments.reduce((n, f) => n + f.size, size) > MAX_TOTAL_PASTE) return 'limit';
    const counts = countSnippet(text);
    if (!counts) return 'invalid';
    fragments.push({key, size, counts});
    return 'ok';
  }

  // Preserve paste order even when two digest operations would finish out of order.
  let pending = Promise.resolve();
  return {
    add(value) {
      const result = pending.then(() => append(value));
      pending = result.catch(() => {});
      return result;
    },
    summary: () => summarize(fragments),
    list: () => fragments.map(({counts: {words, emoji, questions, laughs, range}}) =>
      ({words, emoji, questions, laughs, range: range && [...range]})),
    remove(index) {
      if (Number.isInteger(index) && index >= 0 && index < fragments.length) fragments.splice(index, 1);
    },
  };
}
