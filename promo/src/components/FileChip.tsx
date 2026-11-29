import type { FC } from 'react';
import { C, FONT } from '../timeline';

export const CHIP = { w: 470, h: 128 };

/** An exported chat as it looks in a file manager: an icon, a name, where it came from. */
export const FileChip: FC<{ name: string; from: string; tint: string }> = ({ name, from, tint }) => (
  <div
    style={{
      width: CHIP.w,
      height: CHIP.h,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      gap: 22,
      padding: '0 30px 0 26px',
      borderRadius: 34,
      background: C.white,
      boxShadow: '0 26px 60px rgba(6, 6, 50, 0.42), 0 0 0 2px rgba(20, 20, 43, 0.05)',
      fontFamily: FONT.text,
      color: C.ink,
    }}
  >
    <svg viewBox="0 0 56 68" width={56} height={68} style={{ flex: 'none' }}>
      <path d="M8 0h26l22 22v38a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z" fill={tint} />
      <path d="M34 0l22 22H42a8 8 0 0 1-8-8z" fill="rgba(255,255,255,0.55)" />
      <rect x="12" y="34" width="26" height="6" rx="3" fill="rgba(255,255,255,0.9)" />
      <rect x="12" y="46" width="18" height="6" rx="3" fill="rgba(255,255,255,0.9)" />
    </svg>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontWeight: 800, fontSize: 38, lineHeight: 1.1, whiteSpace: 'nowrap' }}>{name}</div>
      <div style={{ marginTop: 6, fontWeight: 600, fontSize: 26, color: '#5B5E7A', whiteSpace: 'nowrap' }}>{from}</div>
    </div>
  </div>
);
