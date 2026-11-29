import type { CSSProperties, FC, ReactNode } from 'react';
import { useCurrentFrame } from 'remotion';
import { E, clamp01 } from '../timeline';

/**
 * A word that arrives the "blur-slide" way: opacity, rise and blur run on one progress
 * value, so the word comes into focus as it settles.
 */
export const Word: FC<{ at: number; win?: number; dy?: number; blur?: number; style?: CSSProperties; children: ReactNode }> = ({ at, win = 10, dy = 64, blur = 18, style, children }) => {
  const frame = useCurrentFrame();
  const k = E.out(clamp01((frame - at) / win));
  return (
    <span
      style={{
        display: 'inline-block',
        opacity: k,
        transform: `translateY(${(1 - k) * dy}px)`,
        filter: k < 1 ? `blur(${(1 - k) * blur}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/** Something that pops in with a small overshoot. */
export const Pop: FC<{ at: number; win?: number; from?: number; dy?: number; style?: CSSProperties; children: ReactNode }> = ({ at, win = 12, from = 0.6, dy = 30, style, children }) => {
  const frame = useCurrentFrame();
  const k = E.back(clamp01((frame - at) / win));
  const o = clamp01((frame - at) / 4);
  return (
    <div style={{ opacity: o, transform: `translateY(${(1 - k) * dy}px) scale(${from + (1 - from) * k})`, ...style }}>{children}</div>
  );
};
