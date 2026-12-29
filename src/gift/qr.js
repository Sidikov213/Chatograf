import { encode } from 'uqr';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Render the complete link locally. Only module coordinates reach the DOM. */
export function giftQr(url) {
  const { size, data } = encode(url, { ecc: 'M', border: 4 });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const background = document.createElementNS(SVG_NS, 'rect');
  background.setAttribute('width', size);
  background.setAttribute('height', size);
  background.setAttribute('fill', '#fff');

  // Merge adjacent dark modules into horizontal runs in a single path.
  const runs = [];
  for (const [y, row] of data.entries()) {
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue;
      const start = x;
      while (row[x + 1]) x++;
      runs.push(`M${start} ${y}h${x - start + 1}v1H${start}z`);
    }
  }
  const ink = document.createElementNS(SVG_NS, 'path');
  ink.setAttribute('fill', '#14142b');
  ink.setAttribute('d', runs.join(''));
  svg.append(background, ink);
  return svg;
}
