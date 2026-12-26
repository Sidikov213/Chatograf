// Adapt one selected Telegram history to the same in-memory model as a Desktop export.
import { ParseError, People } from '../core/model.js';
import { instantToLocalEpoch, yearRange } from '../core/time.js';

// Bound both short, busy group chats and long messages with captions and links.
const MAX_MESSAGES = 150_000;
const MAX_CHARS = 12_000_000;
// Custom reactions can have no text at all, yet still require an object per entry.
const MAX_DETAILS = 500_000;

function kindOf(media, text) {
  switch (media?.type) {
    case 'photo': case 'voice': case 'audio': case 'sticker': case 'poll': case 'contact':
      return media.type;
    case 'video':
      return media.isRound ? 'round' : media.isAnimation ? 'gif' : 'video';
    case 'document':
      return 'file';
    case 'location': case 'live_location': case 'venue':
      return 'location';
    case 'story': case 'paid':
      return 'media';
    default: // Includes link previews attached to ordinary text.
      return text ? 'text' : 'other';
  }
}

function senderIndex(message, people) {
  let sender;
  try {
    sender = message.sender;
  } catch (error) {
    // mtcute omits userEmpty from its peer index. Keep the actual user ID
    // so two unavailable profiles never become a single participant.
    const peer = message.raw?.fromId ?? message.raw?.peerId;
    if (peer?._ !== 'peerUser' || message._peers?.has(peer) !== false) throw error;
    return people.get(peer.userId, '');
  }
  return people.get(sender.id, sender.displayName);
}

/** @returns {import('../core/model.js').Msg} */
function normalize(message, people, t) {
  const { id, text, media, replyToMessage: reply } = message;
  const msg = { t, from: senderIndex(message, people), text, kind: kindOf(media, text), id };
  if (media?.duration > 0) msg.dur = media.duration;
  if (media?.type === 'sticker' && media.emoji) msg.emoji = media.emoji;
  if (message.forward) msg.fwd = true;
  if (message.editDate && !message.hideEditMark) msg.edited = true;

  // Forum posts also point at their topic root, even without a reply.
  if (reply?.origin === 'same_chat' && !reply.isScheduled && !(reply.isForumTopic && reply.threadId === reply.id)) {
    msg.replyTo = reply.id;
  }
  for (const entity of message.entities ?? []) {
    if (entity.kind === 'text_link' && entity.params.url) (msg.urls ??= []).push(entity.params.url);
  }
  for (const reaction of message.reactions?.reactions ?? []) {
    if (reaction.count <= 0) continue;
    const emoji = reaction.emoji; // Custom emoji are file IDs. Count them without loading any files.
    (msg.reactions ??= []).push({ e: typeof emoji === 'string' ? emoji : '', n: reaction.count });
  }
  return msg;
}

export function checkCancelled(signal) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
}

export function checkYear(year) {
  if (!Number.isInteger(year) || year < 2013 || year > new Date().getFullYear()) throw new ParseError('invalid_year');
}

/**
 * @param {object} options
 * @param {AsyncIterable<import('@mtcute/core').Message>} options.messages Newest first, one chat only.
 * @param {number} options.year Calendar year in the device's time zone.
 * @param {string} options.title
 * @param {'personal'|'group'} options.type
 * @param {AbortSignal} [options.signal]
 * @param {(progress: {scanned: number, count: number}) => void} [options.onProgress]
 * @returns {Promise<import('../core/model.js').Chat>}
 */
export async function collectYear({ messages, year, title, type, signal, onProgress }) {
  checkYear(year);
  if (type !== 'personal' && type !== 'group') throw new ParseError('invalid_chat');
  const { from, to } = yearRange(year);
  const people = new People();
  const seen = new Set();
  const result = [];
  let service = 0, scanned = 0, chars = 0, details = 0;
  const report = () => {
    onProgress?.({ scanned, count: result.length });
    checkCancelled(signal);
  };
  checkCancelled(signal);
  report();
  for await (const message of messages) {
    checkCancelled(signal);
    const t = instantToLocalEpoch(message.date.getTime());
    if (!Number.isFinite(t)) throw new ParseError('invalid_message');
    if (t < from) break; // Close the iterator before it requests any earlier pages.
    scanned++;
    if (t <= to && !seen.has(message.id)) {
      if (message.isService) {
        service++;
      } else {
        if (result.length >= MAX_MESSAGES) throw new ParseError('history_too_large');
        const msg = normalize(message, people, t);
        chars += msg.text.length + (msg.emoji?.length ?? 0);
        for (const url of msg.urls ?? []) chars += url.length;
        for (const reaction of msg.reactions ?? []) chars += reaction.e.length;
        details += (msg.urls?.length ?? 0) + (msg.reactions?.length ?? 0);
        if (chars > MAX_CHARS || details > MAX_DETAILS) throw new ParseError('history_too_large');
        seen.add(msg.id);
        result.push(msg);
      }
    }
    if (scanned % 100 === 0) report();
  }
  checkCancelled(signal);
  if (scanned % 100 !== 0) report();
  for (const person of people.list) if (!person.name) person.name = 'Deleted Account';
  // Telegram timestamps have second precision. Use the actual sending order
  // for ties, and re-sort wall-clock times across daylight saving transitions.
  result.sort((a, b) => a.t - b.t || a.id - b.id);
  return { platform: 'telegram', title: title || 'Telegram', type, participants: people.list, messages: result, service, warnings: [] };
}
