import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePaste } from '../src/core/parse-paste.js';
import { analyze } from '../src/core/analyze.js';
import { localEpoch } from '../src/core/time.js';

test('paste: Telegram Desktop keeps multiline text, names and the order inside a minute', () => {
  const { kind, chat } = parsePaste([
    '\ufeffАня 🌙, [26.12.2026 20:10]',
    'Привет!',
    '',
    'Посмотри, [ссылка на альбом]',
    '',
    'Иван, младший, [26.12.2026 20:10]',
    'Вижу!',
    'Аня 🌙, [26.12.2026 20:09]',
    'Ау',
  ].join('\r\n'));
  assert.equal(kind, 'telegram');
  assert.equal(chat.platform, kind);
  assert.equal(chat.type, 'personal');
  assert.equal(chat.title, 'Аня 🌙 & Иван, младший');
  assert.deepEqual(chat.participants.map((p) => p.name), ['Аня 🌙', 'Иван, младший']);
  assert.deepEqual(chat.messages.map((m) => [m.t, m.from, m.text]), [
    [localEpoch(2026, 12, 26, 20, 9), 0, 'Ау'],
    [localEpoch(2026, 12, 26, 20, 10), 0, 'Привет!\n\nПосмотри, [ссылка на альбом]'],
    [localEpoch(2026, 12, 26, 20, 10), 1, 'Вижу!'],
  ]);
  assert.equal(analyze(chat).totals.messages, 3);
});

test('paste: new Telegram Desktop headers have the author after the timestamp', () => {
  const { kind, chat } = parsePaste([
    '[26.12.2026 14:05] Анна: Привет',
    'Как дела?',
    '[26.12.2026 14:06] Иван: Да',
    '[26.12.2026 14:07] 🍋: Ссылка: https://example.org',
  ].join('\n'));
  assert.equal(kind, 'telegram');
  assert.equal(chat.type, 'group');
  assert.deepEqual(chat.participants.map((p) => p.name), ['Анна', 'Иван', '🍋']);
  assert.deepEqual(chat.messages.map((m) => m.text), ['Привет\nКак дела?', 'Да', 'Ссылка: https://example.org']);
});

test('paste: Telegram mobile recognises full and abbreviated month names and nonbreaking spaces', () => {
  const { chat } = parsePaste([
    'Анна, [26 декабря 2026 г. в 14:05]\nПривет',
    'Иван, [26 дек. 2026\u202fг. в 20:10]\nДа',
    'Ann, [December 26, 2026 at 2:05 PM]\nHey',
    'Ann, [Dec 27, 2026 at 12:01:03\u202fAM]\nHi',
    'Ann, [27 Dec 2026, 12:01 PM]\nHello',
  ].join('\n'));
  assert.deepEqual(chat.messages.map((m) => m.t), [
    localEpoch(2026, 12, 26, 14, 5),
    localEpoch(2026, 12, 26, 14, 5),
    localEpoch(2026, 12, 26, 20, 10),
    localEpoch(2026, 12, 27, 0, 1, 3),
    localEpoch(2026, 12, 27, 12, 1),
  ]);
});

test('paste: numeric Telegram dates, leap years and repeated authors', () => {
  for (const date of ['2/29/24', '29/02/2024', '2024-02-29']) {
    const { chat } = parsePaste('Ann, [' + date + ', 8:05 PM]\nHey\nAnn, [' + date + ', 8:06 PM]\nAgain');
    assert.equal(chat.participants.length, 1);
    assert.deepEqual(chat.messages.map((m) => m.t), [localEpoch(2024, 2, 29, 20, 5), localEpoch(2024, 2, 29, 20, 6)]);
  }
});

test('paste: Android WhatsApp skips service lines and recognises attachments', () => {
  const { kind, chat } = parsePaste([
    '26.12.2026, 20:10 - Сообщения и звонки защищены.',
    '26.12.2026, 20:10 - Аня: Привет!',
    'ещё строка',
    '26.12.2026, 20:11 - Макс: <Без медиафайлов>',
  ].join('\n'));
  assert.equal(kind, 'whatsapp');
  assert.equal(chat.platform, kind);
  assert.equal(chat.service, 1);
  assert.deepEqual(chat.messages.map((m) => [m.kind, m.text]), [['text', 'Привет!\nещё строка'], ['media', '']]);
});

test('paste: iOS WhatsApp and WhatsApp Web with the time first', () => {
  for (const text of [
    '\u200e[12/26/26, 8:10:00\u202fPM] Ann: Hi\n[12/26/26, 8:11:00 PM] ~ Max: Hey',
    '[20:10, 26.12.2026] Ann: Hi\n[20:11, 26.12.2026] Max: Hey',
    '[8:10 PM, 12/26/26] Ann: Hi\n[8:11 PM, 12/26/26] Max: Hey',
  ]) {
    const { kind, chat } = parsePaste(text);
    assert.equal(kind, 'whatsapp');
    assert.deepEqual(chat.participants.map((p) => p.name), ['Ann', 'Max']);
    assert.deepEqual(chat.messages.map((m) => m.t), [localEpoch(2026, 12, 26, 20, 10), localEpoch(2026, 12, 26, 20, 11)]);
  }
});

test('paste: no invented authors or dates for plain prose, fragments or empty messages', () => {
  for (const text of [
    null, undefined, {}, '', ' \n\t', 'Заметки\nСегодня: дела\nЗавтра: отдых',
    'Анна: Привет\nИван: Да', '[20:10] Ann: Hi\n[20:11] Max: Hey',
    'Анна, [26.12.2026 14:05]\nПривет\nАу', '[26.12.2026 14:05] Анна: Привет',
    'Анна, [26.12.2026 14:05]\n\nИван, [26.12.2026 14:06]\nДа',
    'Анна, [26.12.2026 14:05]\nПривет\nИван, [26.12.2026 14:06]\n\u200b',
    'Анна, [26.12.2026 14:05]\nПривет\n\u200b, [26.12.2026 14:06]\nДа',
    '[26.12.2026, 14:05] Анна: Привет\n[26.12.2026, 14:06] Иван:',
    '26.12.2026, 10:00 - Группа создана\n26.12.2026, 10:01 - Анна: Привет',
    '26.12.2026, 10:00 - Группа создана\n26.12.2026, 10:01 - Анна вышла из группы',
    'Вчера я увидел пример\nА, [26.12.2026 20:00]\nодин\nБ, [26.12.2026 20:01]\nдва',
    'Пример текста\n26.12.2026, 10:00 - А: один\n26.12.2026, 10:01 - Б: два',
  ]) assert.equal(parsePaste(text), null, String(text));
});

test('paste: reject invalid dates and times instead of rolling over to the next day', () => {
  for (const stamp of ['29.02.2026 08:04', '32.01.2026 10:00', '26.12.2026 24:00', '26.12.2026 20:60', '26.12.2026 13:01 PM']) {
    assert.equal(parsePaste('Ann, [' + stamp + ']\nHi\nMax, [26.12.2026 20:12]\nHey'), null, stamp);
    assert.equal(parsePaste(stamp + ' - Ann: Hi\n26.12.2026, 20:12 - Max: Hey'), null, stamp);
  }
  assert.equal(parsePaste('Анна, [31 апреля 2026 г. в 14:05]\nА\nИван, [1 мая 2026 г. в 14:05]\nБ'), null);
});
