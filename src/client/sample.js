import { demoChat } from '../core/demo.js';
import { ParseError } from '../core/model.js';
import { instantToLocalEpoch, parts } from '../core/time.js';

// Keep the original message IDs. Participant indexes, including reaction
// authors, refer to the smaller roster of this particular conversation.
function selectMembers(chat, members) {
  const index = new Map(members.map((id, i) => [id, i]));
  const seen = new Set();
  chat.participants = members.map(id => chat.participants[id]);
  chat.messages = chat.messages.filter(message => {
    if (!index.has(message.from)) return false;
    message.from = index.get(message.from);
    if (message.replyTo && !seen.has(message.replyTo)) delete message.replyTo;
    seen.add(message.id);
    if (message.reactions) {
      for (const reaction of message.reactions) {
        reaction.by = reaction.by.filter(id => index.has(id)).map(id => index.get(id));
        reaction.n = reaction.by.length;
      }
      message.reactions = message.reactions.filter(reaction => reaction.n > 0);
      if (!message.reactions.length) delete message.reactions;
    }
    return true;
  });
}

/** Offline dialog picker. Generate only the requested history, on demand. */
export function sampleDialogs(lang = 'ru', signal) {
  const ru = lang === 'ru';
  const dialogs = [
    { title: ru ? 'Шашлыки и дедлайны' : 'Pizza & Deadlines', type: 'group', seed: 2026 },
    { title: ru ? 'Аня' : 'Emma', type: 'personal', seed: 217, members: [2, 0] },
    { title: ru ? 'Планы на выходные' : 'Weekend plans', type: 'group', seed: 981, members: [0, 1, 2] },
    { title: ru ? 'Тимур' : 'Tim', type: 'personal', seed: 357, members: [2, 4] },
  ];
  let listed = false;
  function checkCancelled() {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  }
  return {
    async more() {
      checkCancelled();
      const items = listed ? [] : dialogs.map(({ title, type }) => ({ title, type }));
      listed = true;
      return { items, done: true };
    },

    async read(item, year, onProgress) {
      checkCancelled();
      const dialog = dialogs.find(d => d.title === item?.title && d.type === item.type);
      if (!dialog) throw new ParseError('invalid_chat');
      const now = instantToLocalEpoch(Date.now());
      const { y, mo, d } = parts(now);
      if (!Number.isInteger(year) || year < 2014 || year > y) throw new ParseError('invalid_year');

      onProgress?.({ count: 0, scanned: 0 });
      await new Promise(resolve => setTimeout(resolve, 0));
      checkCancelled();
      const until = year === y ? { untilMonth: mo, untilDay: d } : {};
      const chat = demoChat(lang, { year, seed: dialog.seed, ...until });
      chat.title = dialog.title;
      chat.type = dialog.type;
      // demoChat also inserts a fixed June photo, even if the cutoff is earlier.
      if (year === y) chat.messages = chat.messages.filter(message => message.t <= now);
      if (dialog.members) selectMembers(chat, dialog.members);
      const count = chat.messages.length;
      onProgress?.({ count, scanned: count });
      checkCancelled();
      return chat;
    },
  };
}
