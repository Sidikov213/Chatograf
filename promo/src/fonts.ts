// The product's own font files (copied by scripts/capture.mjs), under the names the
// product's canvas code asks for.

import { staticFile } from 'remotion';
import faces from './generated/fonts.json';

let pending: Promise<void> | null = null;

export const loadFonts = () => {
  if (!pending) {
    pending = Promise.all(
      faces.map(async (f) => {
        const face = new FontFace(f.family, `url(${staticFile('fonts/' + f.file)}) format('woff2')`, { weight: f.weight, style: 'normal', unicodeRange: f.unicodeRange });
        await face.load();
        document.fonts.add(face);
      })
    ).then(() => undefined);
  }
  return pending;
};
