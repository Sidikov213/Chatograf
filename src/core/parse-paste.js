// Clipboard text has no file name or export metadata. Require the first line to
// be a header and at least two complete messages before offering a dated chat.
import { ParseError, People, sortMessages } from './model.js';
import { localEpoch, parts } from './time.js';
import { parseWhatsApp } from './parse-whatsapp.js';

const MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const TELEGRAM = /^(.{1,128}),\s*\[([^\]]{4,48}\d:\d\d[^\]]{0,12})\]$/u;
// Recent Desktop uses "[date time] Name: text". The comma between date and
// time in the similar WhatsApp iOS format distinguishes the two.
const DESKTOP = /^\[(\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}\s+\d{1,2}:\d\d(?::\d\d)?(?:\s*[ap]m)?)\]\s+([^:]{1,128}):(?:\s+(.*))?$/iu;
const CLOCK = /^(.*?),?\s+(?:(?:в|at)\s+)?(\d{1,2})[:.](\d\d)(?:[:.](\d\d))?(?:\s*([ap])\.?\s?m\.?)?$/i;
const NUMERIC = /^(\d{1,4})([.\/-])(\d{1,2})\2(\d{1,4})$/;
const MONTHS = [
  'янв января jan january', 'фев февр февраля feb february', 'мар марта mar march',
  'апр апреля apr april', 'мая май may', 'июн июня jun june',
  'июл июля jul july', 'авг августа aug august', 'сен сент сентября sep sept september',
  'окт октября oct october', 'ноя нояб ноября nov november', 'дек декабря dec december',
].map((names) => names.split(' '));

function dateParts(date, order) {
  const numeric = NUMERIC.exec(date);
  if (numeric) {
    const [, a, , b, c] = numeric;
    const [year, month, day] = order === 'ymd' ? [a, b, c] : order === 'mdy' ? [c, a, b] : [c, b, a];
    if (day.length > 2 || month.length > 2 || ![2, 4].includes(year.length)) return null;
    return [year.length === 2 ? 2000 + +year : +year, +month, +day];
  }
  // Telegram mobile: "26 дек. 2026", "26 December 2026" or "Dec 26, 2026".
  const named = /^(?:(\d{1,2})\s+([а-яёa-z]+)\.?|([a-z]+)\.?\s+(\d{1,2})),?\s+(\d{4})$/i.exec(date);
  if (!named) return null;
  const month = (named[2] || named[3]).toLowerCase();
  return [+named[5], MONTHS.findIndex((names) => names.includes(month)) + 1, +(named[1] || named[4])];
}

function timestamp(stamp, order) {
  const clock = CLOCK.exec(stamp);
  if (!clock) return null;
  const date = clock[1].replace(/\s*г\.$/i, '');
  const fields = dateParts(date, order);
  if (!fields) return null;
  const [y, mo, d] = fields;
  let h = +clock[2];
  const mi = +clock[3], s = +(clock[4] || 0);
  if (clock[5]) {
    if (h < 1 || h > 12) return null;
    h = h % 12 + (clock[5].toLowerCase() === 'p' ? 12 : 0);
  }
  if (h > 23 || mi > 59 || s > 59) return null;
  const t = localEpoch(y, mo, d, h, mi, s);
  // Date.UTC normalises 31 February into March. Never report that as a real date.
  const actual = parts(t);
  return actual.y === y && actual.mo === mo && actual.d === d ? t : null;
}

function telegram(lines) {
  const entries = [];
  let slashOrder;
  for (const line of lines) {
    const clean = line.replace(MARKS, '').trim();
    const header = TELEGRAM.exec(clean);
    const inline = !header && DESKTOP.exec(clean);
    if (!header && !inline) {
      if (!entries.length) return null;
      entries[entries.length - 1].body.push(line);
      continue;
    }
    const name = (header ? header[1] : inline[2]).trim();
    const stamp = header ? header[2] : inline[1];
    const slash = /^(\d{1,2})\/(\d{1,2})\//.exec(stamp);
    if (slash) {
      if (+slash[1] > 12) slashOrder = 'dmy';
      else if (+slash[2] > 12 || (!slashOrder && /[ap]\.?\s?m\.?$/i.test(stamp))) slashOrder = 'mdy';
    }
    entries.push({ name, stamp, body: inline && inline[3] ? [inline[3]] : [] });
  }
  const people = new People();
  const messages = [];
  for (const { name, stamp, body } of entries) {
    const order = /^\d{4}[.\/-]/.test(stamp) ? 'ymd' : stamp.includes('/') ? slashOrder : 'dmy';
    const t = timestamp(stamp, order);
    if (t === null) return null;
    const from = people.get('name:' + name, name);
    messages.push({ t, from, text: body.join('\n').trim(), kind: 'text' });
  }
  const type = people.list.length > 2 ? 'group' : 'personal';
  const title = type === 'group' ? 'Telegram' : people.list.map((p) => p.name).join(' & ');
  return { platform: 'telegram', title, type, participants: people.list, messages: sortMessages(messages), service: 0, warnings: [] };
}

// WhatsApp Web copies "[20:10, 26.12.2026] Name: …". Put the date first so
// the export parser handles authors, continuations, media and service lines.
const TIME_FIRST = /^\[(\d{1,2}:\d\d(?::\d\d)?(?:\s*[ap]\.?\s?m\.?)?),\s*(\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4})\]/i;
const WHATSAPP = /^\[?(\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}[^\]]{4,24}?)(?:\]|\s+[-–]\s+)/;

function whatsapp(lines) {
  const stamps = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/^[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/, '').replace(TIME_FIRST, '[$2, $1]');
    const header = WHATSAPP.exec(line);
    if (header) {
      stamps.push(header[1]);
      lines[i] = line;
    } else if (!i) return null;
  }
  if (stamps.length < 2) return null;
  let chat;
  try {
    chat = parseWhatsApp(lines.join('\n'));
  } catch (e) {
    if (e instanceof ParseError) return null;
    throw e;
  }
  if (stamps.length !== chat.messages.length + chat.service) return null;
  return stamps.every((stamp) => timestamp(stamp, chat.dateOrder) !== null) ? chat : null;
}

/** @returns {{chat: import('./model.js').Chat, kind: 'telegram'|'whatsapp'} | null} */
export function parsePaste(text) {
  if (typeof text !== 'string') return null;
  const lines = text.trim().split(/\r\n?|\n/);
  if (lines.length < 2) return null;
  const chat = telegram(lines) || whatsapp(lines);
  if (!chat || chat.messages.length < 2) return null;
  if (chat.participants.some((p) => !/[\p{L}\p{N}\p{S}]/u.test(p.name))) return null;
  if (chat.messages.some((m) => m.kind === 'text' && !/[^\s\p{Cf}]/u.test(m.text))) return null;
  return { chat, kind: chat.platform };
}
