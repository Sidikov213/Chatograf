// All illustrations are inline SVG. No external images, links or user-supplied markup.
const canvas = art => `<svg viewBox="0 0 400 360" aria-hidden="true" focusable="false">${art}</svg>`;
const ink = '#14142b', sun = '#ffd43a', coral = '#ff5a36', pink = '#ff8fb1', lime = '#c6f35e', blue = '#2b2be8';

function star(x, y, size, fill, turn = 0) {
  return `<path fill="${fill}" transform="translate(${x} ${y}) rotate(${turn}) scale(${size / 50})" d="M0 -50 Q3 -3 42 0 Q3 3 0 50 Q-3 3 -42 0 Q-3 -3 0 -50"/>`;
}

function smile(x, y, angle, wink = false) {
  const eyes = '<ellipse cx="-21" cy="-7" rx="6" ry="15"/>' + (wink
    ? `<path d="M9 -5 q11 -15 24 0" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>`
    : '<ellipse cx="21" cy="-7" rx="6" ry="15"/>');
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${ink}">${eyes}
    <path d="M-36 13 C-24 46,24 46,36 13" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/></g>`;
}

export function coverArt() {
  const bubble = (x, y, tilt, colour, flip) => `<g transform="translate(${x} ${y}) rotate(${tilt})">
    <path fill="${colour}" transform="scale(${flip ? -1 : 1} 1)" d="M-104 0c0-54 42-85 104-85S104-54 104 0 62 85 0 85q-10 0-22-2l-60 26 15-42q-37-22-37-67"/>
    ${smile(flip ? -14 : 14, -4, 0, flip)}</g>`;
  return canvas(`
    ${star(45, 237, 36, pink, 12)}${star(352, 88, 52, '#fff', 7)}
    ${star(296, 52, 23, sun, -5)}${star(94, 303, 19, '#fff')}
    <path d="M17 53l17 16m21-48 7 22m196 254-3 25" stroke="${coral}" stroke-width="10" stroke-linecap="round"/>
    ${bubble(136, 121, -15, sun, false)}
    ${bubble(267, 217, 14, pink, true)}
    ${star(183, 197, 34, '#fff', 18)}`);
}

export const paint = [blue, coral, '#007458', '#e99800', '#bc4090', '#65647a'];

// SVG's pathLength keeps the ring accurate when tiny slices round to <1% in the legend.
export function shareArt(shares, figure, label) {
  let start = 0;
  const arcs = shares.map((share, i) => {
    const fraction = Math.max(0, Math.min(100, 100 * share));
    const arc = `<circle r="124" pathLength="100" stroke="${paint[i]}" stroke-dasharray="${fraction} ${100 - fraction}" stroke-dashoffset="${-start}"/>`;
    start += fraction;
    return arc;
  });
  return canvas(`
    <g transform="translate(200 180) rotate(-90)" fill="none" stroke-width="66">
      <circle r="124" stroke="#deddee"/>${arcs.join('')}
    </g>
    ${star(48, 304, 36, ink, 10)}${star(363, 68, 28, pink, -11)}
    <g text-anchor="middle" fill="${ink}"><text x="200" y="185" style="font:800 ${Math.min(68, 194 / figure.length)}px Unbounded, sans-serif">${figure}</text>
      <text x="200" y="213" style="font:600 19px Onest,sans-serif">${label}</text></g>`);
}

export function clockArt(hours, peak) {
  const max = Math.max(1, hours[peak]);
  // Midnight at the top. One spoke per hour, clockwise.
  const spokes = hours.map((n, i) => {
    const h = Math.round(88 * n / max);
    const colour = !n ? '#55556d' : i === peak ? sun : '#9d92ff';
    return `<rect transform="rotate(${i * 15})" x="-7" y="${-77 - h}" width="14" height="${14 + h}" rx="7" fill="${colour}"/>`;
  }).join('');
  const face = peak >= 19 || peak < 6
    ? `<path d="M12 -49 A51 51 0 1 0 49 14A49 49 0 0 1 12 -49" fill="${sun}"/>${star(22, -24, 21, '#fff')}`
    : `<circle r="48" fill="${sun}"/><g transform="scale(.68)">${smile(0, -6, -8)}</g>`;
  return canvas(`<g transform="translate(200 180)">${spokes}${face}</g>
    ${star(42, 48, 24, pink, -10)}${star(350, 302, 42, '#fff', 8)}`);
}

export function medalArt() {
  // Two ribbons and a scalloped gold medal.
  const scallops = Array.from({ length: 16 }, (_, i) =>
    `<circle transform="rotate(${i * 22.5})" cy="-99" r="26"/>`).join('');
  return canvas(`
    <g transform="translate(204 145) rotate(12)">
      <path d="M-74 34l-51 152 58-19 34 36L6 69Z" fill="${blue}"/>
      <path d="M74 34l51 152-58-19-34 36L-6 69Z" fill="${ink}"/>
      <g fill="${sun}">${scallops}<circle r="101"/></g>
      <circle r="96" fill="none" stroke="${ink}" stroke-width="4" stroke-dasharray="4 8"/>
      <path fill="${coral}" d="M0-77L22-25 79-19 36 18 46 73 0 46 -46 73 -36 18 -79-19 -22-25Z"/>
      <g transform="scale(.7)">${smile(0,-2,-2,true)}</g>
    </g>
    ${star(49, 90, 43, '#fff', 13)}${star(359, 176, 34, ink, -12)}${star(364, 228, 15, '#fff')}`);
}

export function sparkArt() {
  return canvas(`
    <g transform="rotate(6 200 180)">
      ${[pink, coral, lime].map((c, i) =>
        `<path fill="${c}" transform="translate(${(i - 1) * 55} 0)" d="M188 29H292L226 145H307L123 334L170 201H86Z"/>`
      ).join('')}
    </g>
    ${star(314, 54, 28, '#fff')}${star(72, 283, 38, sun, 9)}${star(336, 249, 46, '#fff', 14)}`);
}

export function letterArt() {
  return canvas(`
    <g transform="translate(206 210) rotate(-8)">
      <path fill="${blue}" d="M-140-40Q-154-62-127-82L-19-151Q0-164 19-151L127-82Q154-62 140-40V93H-140Z"/>
      <path fill="${coral}" d="M0 49C-24 26-109-20-105-81A57 57 0 0 1 0-111A57 57 0 0 1 105-81C109-20 24 26 0 49"/>
      ${smile(0, -71, 0)}
      <path fill="#fff" d="M-145-58L0 33 145-58V84Q145 106 124 106H-124Q-145 106-145 84Z"/>
      <path d="M-141 94L-13 9Q0 0 13 9L141 94Q136 106 124 106H-124Q-136 106-141 94" fill="#e1defe"/>
    </g>
    ${star(45, 91, 47, ink, 13)}${star(334, 57, 34, blue, -12)}${star(363, 91, 17, pink)}`);
}
