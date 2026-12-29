// Public, anonymous gift data. A fragment is readable by anyone with the
// link. Only write the numbers used in the six scenes, never the chat object.
import { giftRoster } from './html.js';

const VERSION = 1;
const MAX_CODE = 280;
const MAX_INT = 0xffffffff;
const HEADER = 9;
const HOURS = 24;
const MAX_FIELDS = HEADER + HOURS + 6 + 4 * 2;

// Unsigned LEB128 keeps sparse hours and small counts at one byte each.
function pack(fields) {
  let bytes = '';
  for (let n of fields) {
    if (!Number.isInteger(n) || n < 0 || n > MAX_INT) return null;
    while (n >= 128) {
      bytes += String.fromCharCode((n & 127) | 128);
      n >>>= 7;
    }
    bytes += String.fromCharCode(n);
  }
  return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unpack(code) {
  const bytes = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  const fields = [];
  let n = 0, scale = 1;
  for (let i = 0; i < bytes.length; i++) {
    if (fields.length === MAX_FIELDS || scale > MAX_INT) return null;
    const b = bytes.charCodeAt(i);
    n += (b & 127) * scale;
    if (b & 128) scale *= 128;
    else {
      fields.push(n);
      n = 0;
      scale = 1;
    }
  }
  // Reject overflows, partial or overlong integers and noncanonical base64.
  return pack(fields) === code ? fields : null;
}

function readGift(fields) {
  // Zero means all years. Five replies means four rows plus the "fastest" caption.
  const [version, year, activeDays, days, words, emojis, photo, count, replies] = fields;
  if (version !== VERSION || (year && (year < 1970 || year > 9999))) return null;
  if (activeDays > (year ? 366 : 3_000_000) || days > activeDays) return null;
  if (replies > 5 || replies > count || (replies && count < 2)) return null;
  const visible = count > 6 ? 5 : count;
  const start = HEADER + HOURS;
  if (fields.length !== start + visible + 2 * Math.min(replies, 4)) return null;

  const hours = fields.slice(HEADER, start);
  const messages = hours.reduce((sum, n) => sum + n, 0);
  if (messages > MAX_INT || photo > messages || count > messages || activeDays > messages) return null;
  if (messages ? !count || !days || replies >= messages : words || emojis) return null;

  const shares = fields.slice(start, start + visible);
  if (shares.some((n, i) => !n || (i && n > shares[i - 1]))) return null;
  const tail = messages - shares.reduce((sum, n) => sum + n, 0);
  const hidden = count - visible;
  if (tail < hidden || tail > hidden * (shares[visible - 1] || 0)) return null;

  const responses = [];
  for (let j = start + visible; j < fields.length; j += 2) {
    const i = fields[j], seconds = fields[j + 1];
    if (i >= count || seconds > 6 * 3600 || responses.some(r => r.i === i || r.seconds > seconds)) return null;
    responses.push({ i, seconds });
  }
  return {
    year: year || null,
    stats: {
      totals: { messages, words, emojis, kinds: { photo } },
      range: { activeDays },
      records: { peakHour: hours.indexOf(Math.max(...hours)), streak: days ? { days } : null },
      hours,
      roster: { count, shares, responses, more: replies === 5 },
    },
  };
}

export function encodeGift(stats, year = null) {
  try {
    const { range, records, totals, hours } = stats;
    if (year === 0 || !Array.isArray(hours) || hours.length !== HOURS) return null;
    const { count, shares, responses, more } = stats.roster ?? giftRoster(stats.people);
    if (shares.length > 6 || responses.length > 4) return null;
    const fields = [
      VERSION, year ?? 0, range.activeDays, records.streak?.days ?? 0,
      totals.words, totals.emojis, totals.kinds.photo ?? 0, count, more ? 5 : responses.length,
      ...hours, ...shares,
    ];
    // Rank before rounding to the display precision so sub-second ties stay in order.
    for (const { i, seconds } of responses) {
      if (!Number.isFinite(seconds) || seconds < 0) return null;
      fields.push(i, Math.round(seconds));
    }
    const code = pack(fields);
    if (!code || code.length > MAX_CODE) return null;
    const gift = readGift(fields);
    return gift && gift.stats.totals.messages === totals.messages ? code : null;
  } catch {
    return null;
  }
}

export function decodeGift(code) {
  if (typeof code !== 'string' || code.length > MAX_CODE || !/^[\w-]+$/.test(code)) return null;
  try {
    const fields = unpack(code);
    return fields && readGift(fields);
  } catch {
    return null;
  }
}
