// A portable, script-free keepsake. Render only the fields needed by each
// scene. A JSON dump of the original stats would contain quotes, names and URLs.
import { clockArt, coverArt, letterArt, medalArt, paint, shareArt, sparkArt } from './art.js';
import { style } from './style.js';

const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function label(value, limit = 48) {
  const text = String(value ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
  return escape(text.length <= limit ? text : [...text].slice(0, limit).join('') + '…');
}

const brand = `<svg viewBox="0 0 34 34" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd"
  d="M1 7Q1 1 7 1H27Q33 1 33 7V20Q33 26 27 26H13L1 33ZM8 12H12V20H8ZM15 7H19V20H15ZM22 10H26V20H22Z"/></svg>`;
const arrow = up => `<svg viewBox="0 0 44 44" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2">
  <circle cx="22" cy="22" r="20.5"/><path transform="rotate(${up ? 180 : 0} 22 22)" d="M22 13V31M14 23L22 31 30 23"/></g></svg>`;

const big = text => `<strong class="big${text.length > 9 ? ' wider' : text.length > 6 ? ' wide' : ''}">${text}</strong>`;
const row = (who, value, extra = '', color = null) =>
  `<li class="row">${color ? `<i style="background:${color}"></i>` : ''}<bdi class="who">${who}</bdi>${extra ? `<small>${extra}</small>` : ''}<b>${value}</b></li>`;

// A gift only needs the visible shares and the four fastest replies. Keep
// the original rank for anonymous labels even when a reply is from the tail.
export function giftRoster(people) {
  const count = people.length;
  const shares = people.slice(0, count > 6 ? 5 : 6).map(p => p.messages);
  const responses = [];
  let more = false;
  for (let i = 0; i < count; i++) {
    const seconds = people[i].medianReply;
    if (!Number.isFinite(seconds)) continue;
    if (responses.length === 4) {
      more = true;
      if (seconds >= responses[3].seconds) continue;
      responses.pop();
    }
    responses.push({ i, seconds });
    responses.sort((a, b) => a.seconds - b.seconds);
  }
  return { count, shares, responses, more };
}

/**
 * names is an explicit opt-in, a callback from local participant index to
 * display name. fonts is optional, trusted @font-face CSS from our build.
 */
export function giftHtml({ stats, L, year, names = null, title = null, fonts = '' }) {
  const { totals, people, records, range, hours } = stats;
  const { count: personCount, shares: amounts, responses, more } = stats.roster ?? giftRoster(people);
  if (stats.roster) names = null;
  const ru = L.lang === 'ru';
  const t = (a, b) => ru ? a : b;
  const count = totals.messages;
  const period = Number.isInteger(year) ? String(year) : t('За всё время', 'All time');
  const heading = t('Наш чат', 'Our chat');
  const titleText = names && title ? label(title, 42) : '';
  const name = i => (names && label(names(people[i].idx))) || L.t('common.anon', { n: i + 1 });
  const unit = (key, n) => `<p class="unit">${L.plural(key, n)}</p>`;
  const note = text => `<p class="note">${text}</p>`;
  const caption = text => `<p class="fine">${text}</p>`;
  const titleFor = text => `<h2>${text}</h2>`;
  const scenes = [];
  function add(id, description, art, text) {
    scenes.push({ id, description, art, text });
  }

  add('cover', heading, coverArt(),
    `<h1>${titleText ? `<bdi>${titleText}</bdi>` : heading}</h1>` +
    big(L.num(count)) + unit('message', count) +
    note(`${L.count('day', range.activeDays)} ${t('на связи', 'in touch')} · ${L.count('person', personCount)}`));

  const split = t('Кто сколько пишет', 'Who sent what');
  const shares = amounts.map((n, i) => ({ who: name(i), n }));
  if (personCount > 6) shares.push({ who: L.t('common.others'), n: count - shares.reduce((n, p) => n + p.n, 0) });
  const proportion = n => count ? n / count : 0;
  const legend = shares.map(({ who, n }, i) => row(who, escape(L.pct1(proportion(n))), L.num(n), paint[i]));
  add('mix', split, shareArt(shares.map(s => proportion(s.n)), L.num(personCount), L.plural('person', personCount)),
    titleFor(split) + (legend.length ? `<ol class="roster">${legend.join('')}</ol>` : note(t('Сообщений пока нет.', 'No messages yet.'))));

  const peak = records.peakHour;
  const hourTitle = t('Наш час пик', 'Our busiest hour');
  const peakText = count ? big(L.hour(peak)) +
    note(t(`С ${L.hour(peak)} до ${L.hour((peak + 1) % 24)} в чате ${L.count('message', hours[peak])}.`,
      `${L.count('message', hours[peak])} between ${L.hour(peak)} and ${L.hour((peak + 1) % 24)}.`)) +
    caption(t('Сверху полночь. Чем длиннее луч, тем больше сообщений за этот час.', 'Midnight is at the top. Longer rays mean more messages in that hour.'))
    : note(t('Ждём первое сообщение.', 'Waiting for the first message.'));
  add('clock', hourTitle, clockArt(hours, peak), titleFor(hourTitle) + peakText);

  const days = records.streak?.days || 0;
  const streak = t('Рекордная серия', 'Our longest streak');
  add('streak', streak, medalArt(), titleFor(streak) + big(L.num(days)) +
    `<p class="unit">${L.plural('day', days)}${days > 1 ? t(' подряд', ' in a row') : ''}</p>` +
    note(days < 2 ? t('Напишем друг другу завтра?', 'Same time tomorrow?') :
      t('Каждый день кто-то писал в чат. Ни одного пропуска!', 'A message every day. We never skipped a beat!')));

  const answer = t('Время ответа', 'Reply time');
  const responseText = responses.length ? `<ol class="roster">${responses.map(({ i, seconds }) =>
    row(name(i), L.dur(seconds))).join('')}</ol>` +
    caption((more ? t('Четыре самых быстрых участника. ', 'Four fastest participants. ') : '') +
      t('Медианное время до ответа другому участнику. Паузы от шести часов в расчёт не входят.',
      'Median time to reply to someone else. Gaps of six hours or more are excluded.'))
    : note(t('Пока не было ответов в пределах шести часов.', 'No replies within six hours yet.'));
  add('reply', answer, sparkArt(), titleFor(answer) + responseText);

  const end = t('До следующего сообщения!', 'Until the next message!');
  const recap = [['word', totals.words], ['emoji', totals.emojis], ['photo', totals.kinds.photo || 0]]
    .filter(([, n]) => n > 0);
  if (!recap.length) recap.push(['message', count], ['day', range.activeDays]);
  add('outro', end, letterArt(), titleFor(end) +
    `<div class="summary">${recap.map(([key, n]) => `<span><b>${L.num(n)}</b>${L.plural(key, n)}</span>`).join('')}</div>` +
    note(t('Спасибо за наш чат.', 'Thanks for keeping in touch.')));

  const pages = scenes.map(({ id, art, text }, i) => {
    const last = i === scenes.length - 1;
    const steps = scenes.map((scene, j) =>
      `<a href="#${scene.id}" aria-label="${j + 1}. ${escape(scene.description)}"${i === j ? ' aria-current="step"' : ''}></a>`);
    const action = last ? t('В начало', 'Start over') : t('Дальше', 'Next');
    return `<section class="${id}" id="${id}" tabindex="-1"><article>
      <header><span class="brand">${brand}${L.dict.brand}</span><span class="period">${period}</span></header>
      <div class="main"><div class="body">${text}</div><figure class="art">${art}</figure></div>
      <footer><nav class="steps" aria-label="${t('Страницы','Pages')}">${steps.join('')}</nav>
      <a class="next" href="#${scenes[last ? 0 : i + 1].id}">${action}${arrow(last)}</a></footer>
    </article></section>`;
  });
  return `<!doctype html>
<html lang="${ru ? 'ru' : 'en'}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${heading} · ${period} · ${L.dict.brand}</title>
<style>${fonts}${style}</style></head>
<body><main>${pages.join('')}</main></body></html>`;
}
