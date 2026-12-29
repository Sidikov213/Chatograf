import { bubble, disc, fit, label, logoMark, setFont, W } from './draw.js';
import { emojiDisplay, findEmoji } from '../core/text.js';

const blue = '#2B2BE8', ink = '#14142B', sun = '#FFD43A', coral = '#FF5A36', white = '#FFFFFF';

// Canvas counterpart of the two characters on the gift cover, ready to draw
// immediately, even when exporting from a local HTML file.
function characters(c) {
  c.save();
  c.translate(624, 24);
  c.scale(1.06, 1.06);
  c.lineCap = 'round';
  const shape = new Path2D('M-104 0c0-54 42-85 104-85S104-54 104 0 62 85 0 85q-10 0-22-2l-60 26 15-42q-37-22-37-67');
  const smile = new Path2D('M-36 13 C-24 46,24 46,36 13');
  const star = new Path2D('M0 -50 Q3 -3 42 0 Q3 3 0 50 Q-3 3 -42 0 Q-3 -3 0 -50');
  for (const [x, y, tilt, colour, wink] of [[136, 121, -0.26, sun, false], [267, 217, 0.24, coral, true]]) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    if (wink) c.scale(-1, 1);
    c.fillStyle = colour;
    c.fill(shape);
    c.translate(14, -4);
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 7;
    c.stroke(smile);
    c.beginPath();
    c.ellipse(-21, -7, 6, 15, 0, 0, Math.PI * 2);
    if (wink) c.stroke(new Path2D('M9 -5 q11 -15 24 0'));
    else c.ellipse(21, -7, 6, 15, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  for (const [x, y, scale, colour] of [[45, 237, 0.65, '#FF8FB1'], [338, 83, 0.93, white], [286, 53, 0.44, sun], [183, 197, 0.68, white]]) {
    c.save();
    c.translate(x, y);
    c.rotate(0.18);
    c.scale(scale, scale);
    c.fillStyle = colour;
    c.fill(star);
    c.restore();
  }
  c.strokeStyle = coral;
  c.lineWidth = 9;
  c.stroke(new Path2D('M17 53l17 16m21-48 7 22'));
  c.restore();
}

/** A 4:5 postcard. Only aggregate counts and emoji can appear in the export. */
export function snippetCard(L, stats, site) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 1350;
  const c = canvas.getContext('2d');
  c.fillStyle = blue;
  c.fillRect(0, 0, W, canvas.height);

  const ru = L.lang === 'ru';
  const multi = stats.fragments > 1;
  const title = multi ? (ru ? ['Наши', 'моменты'] : ['Our', 'highlights'])
    : (ru ? ['Фрагмент', 'чата'] : ['Chat', 'excerpt']);
  fit(c, ru && !multi ? title[0] : title[1], 'display', 850, 106, 548);
  label(c, title[0], 60, multi ? 142 : 178, white);
  label(c, title[1], 60, multi ? 236 : 288, white);
  if (multi) {
    setFont(c, 'text', 650, 46);
    label(c, L.count('fragment', stats.fragments), 64, 322, sun);
  }
  characters(c);

  const top = stats.topEmoji.filter(({ label }) => label && findEmoji(label)[0] === label).slice(0, 3);
  const metrics = [
    [ru ? 'Слова' : 'Words', stats.words],
    [ru ? 'Эмодзи' : 'Emoji', stats.emoji],
    [ru ? 'Смех' : 'Laughs', stats.laughs],
    [ru ? 'Знаки вопроса' : 'Question marks', stats.questions],
  ];
  const left = 64, right = 140, width = W - left - right;
  const row = (start, x, y) => {
    for (let i = 0; i < 2; i++) {
      const [caption, count] = metrics[start + i];
      const cx = x + width * (i + 0.5) / 2;
      fit(c, caption, 'text', 600, 41, 370);
      label(c, caption, cx, y - 45, ink, 'center');
      const number = L.num(count);
      const size = fit(c, number, 'display', 850, 111, 370);
      label(c, number, cx, y + 36 + size * 0.38, blue, 'center');
    }
  };
  if (top.length) {
    bubble(c, left, 396, width, 492, 72, white);
    row(0, left, 527);
    c.fillStyle = '#E5E5FA';
    c.fillRect(left + 54, 641, width - 108, 3);
    row(2, left, 754);

    bubble(c, right, 942, width, 222, 72, sun, 'right');
    setFont(c, 'display', 750, 43);
    label(c, ru ? 'Топ' : 'Top', right + 56, 1043, ink);
    label(c, ru ? 'эмодзи' : 'emoji', right + 56, 1094, ink);
    top.forEach(({ label: glyph, count }, i) => {
      const x = right + 300 + 540 * (i + 0.5) / top.length;
      disc(c, x, 1026, 59, white);
      c.font = '78px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.fillText(emojiDisplay(glyph), x, 1054, 94);
      const number = '×' + L.num(count);
      fit(c, number, 'text', 750, 36, 152, 15);
      label(c, number, x, 1134, ink, 'center');
    });
  } else {
    bubble(c, left, 396, width, 353, 72, white);
    row(0, left, 572);
    bubble(c, right, 811, width, 353, 72, sun, 'right');
    row(2, right, 987);
  }

  logoMark(c, left, 1241, 58, white, blue);
  setFont(c, 'display', 750, 36);
  label(c, L.dict.brand, left + 78, 1282, white);
  if (site) {
    const available = W - 2 * left - 118 - c.measureText(L.dict.brand).width;
    fit(c, site, 'text', 600, 32, available, 14);
    c.textAlign = 'right';
    c.fillText(site, W - left, 1282, available);
  }
  return canvas;
}
