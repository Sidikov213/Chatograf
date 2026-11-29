// From video-shotcraft (Apache-2.0), assets/lib/FlashCut.tsx: a warm-white bloom over a hard cut.

import type { FC } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

export const FlashCut: FC<{ duration?: number }> = ({ duration = 10 }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, duration * 0.4, duration], [0, 0.85, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity: o,
        background: 'radial-gradient(ellipse at 50% 45%, rgba(255,248,235,0.98), rgba(255,244,224,0.55) 55%, transparent 80%)',
      }}
    />
  );
};
