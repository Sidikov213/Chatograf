// A clipboard selection is not an export. Keep the aggregate, never a fake timeline.
import { parsePaste } from './parse-paste.js';
import { RE_WORD, RE_LINK, normWord, isContentWord, isLaugh, findEmoji, emojiKey, emojiDisplay, LAUGH_EMOJI } from './text.js';

export const MAX_PASTE = 250000;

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

const add = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);

export function analyzeSnippet(value) {
  if (typeof value !== 'string' || value.length > MAX_PASTE) return null;
  const text = value.replace(/\r\n?/g, '\n').trim();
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
    participants: authors.size,
    senders: top(authors, 5),
    topWords: top(vocab, 5).filter(i => i.count > 1),
    topEmoji: top(icons, 5, emojiDisplay),
  };
}
