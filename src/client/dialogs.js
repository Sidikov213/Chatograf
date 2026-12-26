import { ParseError } from '../core/model.js';
import { checkCancelled, checkYear, collectYear } from './history.js';

function dialogType(peer) {
  if (peer.type === 'user') {
    // Exclude the Telegram service conversation that sends sign-in codes.
    if (peer.isSelf || peer.isBot || peer.isDeleted || peer.id === 777000) return null;
    return 'personal';
  }
  if (peer.type !== 'chat' || !peer.isMember || peer.isLikelyUnavailable) return null;
  // isGroup also includes monoforums (direct messages to a channel).
  if (['group', 'supergroup', 'gigagroup'].includes(peer.chatType)) return 'group';
  return null;
}

/**
 * @param {import('@mtcute/web').TelegramClient} client
 * @param {AbortSignal} [signal]
 */
export function createDialogs(client, signal) {
  const seen = new Set();
  let peers = new WeakMap();
  let iterator, pending;
  let done = false;

  signal?.addEventListener('abort', () => {
    peers = new WeakMap();
    seen.clear();
    // Drop the suspended iterator and its current page of dialog previews.
    iterator = undefined;
  }, { once: true });

  async function nextPage() {
    checkCancelled(signal);
    const items = [];
    if (done) return { items, done };
    // 'keep' leaves folderId unset, so the archive participates in pagination.
    iterator ??= client.iterDialogs({ archived: 'keep' });
    for (let scanned = 0; scanned < 100 && items.length < 40; scanned++) {
      const step = await iterator.next();
      checkCancelled(signal);
      if (step.done) {
        done = true;
        iterator = undefined;
        seen.clear();
        break;
      }
      const { peer } = step.value;
      const type = dialogType(peer);
      if (!type || seen.has(peer.id)) continue;
      const item = Object.freeze({ title: peer.displayName, type });
      peers.set(item, peer.inputPeer);
      seen.add(peer.id);
      items.push(item);
    }
    return { items, done };
  }

  function more() {
    // Repeated taps during a request must not interleave reads from the iterator.
    return pending ??= nextPage().finally(() => { pending = undefined; });
  }

  async function read(item, year, onProgress) {
    checkCancelled(signal);
    const peer = peers.get(item);
    if (!peer) throw new ParseError('invalid_chat');
    checkYear(year);
    // getHistory expects an exclusive offset in Unix seconds, in real time.
    const date = Math.floor(new Date(year + 1, 0, 1).getTime() / 1000);
    const messages = client.iterHistory(peer, { offset: { id: 0, date } });
    return collectYear({ messages, year, title: item.title, type: item.type, signal, onProgress });
  }

  return { more, read };
}
