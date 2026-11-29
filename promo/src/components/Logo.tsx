// The product's mark, with the same geometry as logoSvg() in src/ui/dom.js.

import type { FC } from 'react';
import { useCurrentFrame } from 'remotion';
import { CUT, FONT, clamp01 } from '../timeline';

/** The app icon: the mark on its blue tile. */
export const AppIcon: FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} style={{ display: 'block' }}>
    <rect width="64" height="64" rx="14" fill="#2B2BE8" />
    <path d="M14 16a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H26l-12 9z" fill="#fff" />
    <rect x="21" y="27" width="5" height="9" rx="1.5" fill="#2B2BE8" />
    <rect x="29.5" y="21" width="5" height="15" rx="1.5" fill="#FF5A36" />
    <rect x="38" y="16" width="5" height="20" rx="1.5" fill="#2B2BE8" />
  </svg>
);

/** The mark alone, for a blue background. `size` is its width. */
export const Mark: FC<{ size: number }> = ({ size }) => (
  <svg viewBox="13 9 38 43" width={size} height={(size * 43) / 38} style={{ display: 'block' }}>
    <path d="M14 16a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H26l-12 9z" fill="#fff" />
    <rect x="21" y="27" width="5" height="9" rx="1.5" fill="#2B2BE8" />
    <rect x="29.5" y="21" width="5" height="15" rx="1.5" fill="#FF5A36" />
    <rect x="38" y="16" width="5" height="20" rx="1.5" fill="#2B2BE8" />
  </svg>
);

/**
 * The name under the screen while the site and the cards are shown. It sits in the strip
 * that social apps cover with their own buttons, so it is a signature, not information.
 */
export const BrandTag: FC = () => {
  const frame = useCurrentFrame();
  // Not over the wall of cards: there it would be one more thing lying on the picture.
  const wall = frame < CUT.wall ? clamp01((CUT.wall - 2 - frame) / 4) : clamp01((frame - CUT.stage - 6) / 10);
  const o = Math.min(clamp01((frame - CUT.page - 12) / 10), clamp01((CUT.privacy - 8 - frame) / 8), wall);
  if (o <= 0) return null;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1622, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, opacity: 0.78 * o }}>
      <Mark size={44} />
      <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 38, letterSpacing: '-0.01em', color: '#fff' }}>Чатограф</span>
    </div>
  );
};
