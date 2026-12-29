import { findEmoji } from '../core/text.js';

// A card can only carry the five numbers and up to three emoji visible in
// the saved PNG. Never serialise the original summary or its word tables.
export function encodeCard(stats) {
  const {fragments, words, emoji, laughs, questions, topEmoji} = stats;
  const icons = topEmoji.slice(0, 3).map(({label, count}) => [label, count]);
  const data = JSON.stringify([1, fragments, words, emoji, laughs, questions, icons]);
  if (data.length > 240) return null;
  const code = btoa(String.fromCharCode(...new TextEncoder().encode(data)))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return decodeCard(code) ? code : null;
}

export function decodeCard(code) {
  if (typeof code !== 'string' || !/^[\w-]{1,400}$/.test(code)) return null;
  try {
    const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
    const text = new TextDecoder('utf-8', {fatal:true}).decode(Uint8Array.from(raw, c => c.charCodeAt(0)));
    const fields = JSON.parse(text);
    if (!Array.isArray(fields) || fields.length !== 7 || JSON.stringify(fields) !== text) return null;
    const [version, fragments, words, emoji, laughs, questions, icons] = fields;
    if (version !== 1 || ![fragments, words, emoji, laughs, questions].every(n =>
      Number.isInteger(n) && n >= 0 && n <= 1_000_000)) return null;
    if (fragments < 1 || fragments > 24 || !words && !emoji && !questions || laughs > words + emoji) return null;
    if (!Array.isArray(icons) || icons.length > 3 || !!icons.length !== !!emoji) return null;
    const topEmoji = [];
    let remaining = emoji;
    for (const pair of icons) {
      if (!Array.isArray(pair) || pair.length !== 2) return null;
      const [label, count] = pair;
      if (typeof label !== 'string' || label.length > 32 || findEmoji(label)[0] !== label ||
          !Number.isInteger(count) || count < 1 || count > remaining ||
          topEmoji.some(e => e.label === label || count > e.count)) return null;
      topEmoji.push({label, count});
      remaining -= count;
    }
    return {fragments, words, emoji, laughs, questions, topEmoji};
  } catch {
    return null;
  }
}
