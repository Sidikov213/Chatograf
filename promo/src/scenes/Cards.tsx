// 337 – 669. All twelve cards as a wall (the "page waterfall" from video-shotcraft, after
// its VerticalTicker), then the wall steps back and single cards come forward, each on
// the phrase that names it. Cards are painted live by the product's code.

import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Card } from '../components/Card';
import { FINAL } from '../product';
import { CUT, E, FPS, SCREEN, clamp01, lerp, p } from '../timeline';
import { ws } from '../vo';

const BG = '#0D0D1F';

// ---- the wall ----------------------------------------------------------------

const COL_W = 400;
const COL_H = Math.round((COL_W * 16) / 9);
const GAP = 28;
// Loop times differ by a quarter or more, and the middle column runs the other way,
// so the columns never look locked together.
const COLUMNS: Array<{ ids: string[]; seconds: number; dir: -1 | 1 }> = [
  { ids: ['cover', 'who', 'clock', 'media'], seconds: 12, dir: -1 },
  { ids: ['messages', 'months', 'speed', 'awards'], seconds: 9, dir: 1 },
  { ids: ['words', 'streak', 'emoji', 'summary'], seconds: 14, dir: -1 },
];

const Column: FC<{ ids: string[]; seconds: number; dir: -1 | 1; local: number }> = ({ ids, seconds, dir, local }) => {
  const loop = seconds * FPS;
  const progress = (((local % loop) + loop) % loop) / loop;
  // Two copies one after the other: moving by exactly one copy is invisible.
  const period = ids.length * (COL_H + GAP);
  const y = dir === -1 ? -progress * period : -period + progress * period;
  return (
    <div style={{ width: COL_W, flex: 'none' }}>
      <div style={{ transform: `translateY(${y}px)` }}>
        {[...ids, ...ids].map((id, i) => (
          <div key={i} style={{ marginBottom: GAP, borderRadius: 30, overflow: 'hidden' }}>
            <Card id={id} t={FINAL} width={COL_W} px={520} />
          </div>
        ))}
      </div>
    </div>
  );
};

const Wall: FC<{ frame: number }> = ({ frame }) => {
  const local = frame - CUT.wall;
  const back = p(frame, CUT.stage, 14, E.inOut);
  const out = p(frame, CUT.privacy - 14, 14, E.inOut);
  // A slow push in while the wall is the picture, a step back when it becomes the backdrop.
  const scale = lerp(lerp(1.2, 1.26, clamp01(local / 40)), 1.12, back);
  return (
    <AbsoluteFill style={{ opacity: lerp(1, 0.26, back) * (1 - out), filter: back > 0 ? `blur(${back * 7}px)` : undefined }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          justifyContent: 'center',
          gap: GAP,
          transformOrigin: 'center center',
          transform: `perspective(1000px) rotateX(20deg) rotateZ(-5deg) scale(${scale})`,
        }}
      >
        {COLUMNS.map((col, i) => (
          <Column key={i} {...col} local={local} />
        ))}
      </div>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 220, background: `linear-gradient(to bottom, ${BG} 0%, transparent 100%)` }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 220, background: `linear-gradient(to top, ${BG} 0%, transparent 100%)` }} />
    </AbsoluteFill>
  );
};

// ---- one card at a time --------------------------------------------------------

// `speed` runs the card's own entrance faster than in the product: a card is on screen
// for a second or so here, and five there.
const SHOTS: Array<{ id: string; at: number; speed: number }> = [
  { id: 'messages', at: CUT.stage, speed: 1.7 },
  { id: 'who', at: CUT.who, speed: 1.5 },
  { id: 'speed', at: CUT.speed, speed: 1.6 },
  { id: 'words', at: CUT.words, speed: 2.4 },
  { id: 'emoji', at: CUT.emoji, speed: 1.6 },
  { id: 'awards', at: CUT.awards, speed: 1.25 },
];
const END = CUT.privacy;

// The awards card names five people; the voice names three of the titles. A spotlight
// follows them: rows 0, 3 and 4 of the card (see the "awards" slide in slides.js).
const K = SCREEN.w / 1080;
const rowTop = (i: number) => (410 + i * 262) * K;
const ROW = { x: 84 * K, w: 912 * K, h: 238 * K, r: 44 * K };
const NAMED: Array<{ row: number; at: number }> = [
  { row: 0, at: ws(42) },
  { row: 3, at: ws(44) },
  { row: 4, at: ws(45) },
];

const Spotlight: FC<{ frame: number }> = ({ frame }) => {
  const on = p(frame, NAMED[0].at - 3, 5, E.linear) * (1 - p(frame, END - 12, 6, E.linear));
  if (on <= 0) return null;
  let y = rowTop(NAMED[0].row);
  for (let i = 1; i < NAMED.length; i++) y = lerp(y, rowTop(NAMED[i].row), p(frame, NAMED[i].at - 4, 7, E.inOut));
  return (
    <div
      style={{
        position: 'absolute',
        left: ROW.x,
        top: y,
        width: ROW.w,
        height: ROW.h,
        borderRadius: ROW.r,
        boxShadow: `0 0 0 3000px rgba(13, 13, 31, ${0.62 * on}), 0 0 0 5px rgba(255, 255, 255, ${on})`,
      }}
    />
  );
};

const Shot: FC<{ frame: number; index: number }> = ({ frame, index }) => {
  const shot = SHOTS[index];
  const next = index + 1 < SHOTS.length ? SHOTS[index + 1].at : END - 12;
  if (frame < shot.at || frame >= next + 7) return null;
  const k = p(frame, shot.at, 11, E.back);
  const rise = p(frame, shot.at, 11);
  const leave = p(frame, next, 6, E.inOut);
  const tilt = (index % 2 ? 2.5 : -2.5) * (1 - rise);
  return (
    <div
      style={{
        position: 'absolute',
        left: SCREEN.x,
        top: SCREEN.y,
        width: SCREEN.w,
        height: SCREEN.h,
        borderRadius: SCREEN.r,
        overflow: 'hidden',
        opacity: clamp01((frame - shot.at + 1) / 3) * (1 - leave),
        transform: `translateY(${(1 - rise) * 80 - leave * 50}px) rotate(${tilt}deg) scale(${(0.84 + 0.16 * k) * (1 - 0.08 * leave)})`,
        boxShadow: '0 50px 130px rgba(0, 0, 0, 0.6), 0 0 0 2px rgba(255, 255, 255, 0.12)',
      }}
    >
      <Card id={shot.id} t={0.1 + ((frame - shot.at) / FPS) * shot.speed} width={SCREEN.w} />
      {shot.id === 'awards' ? <Spotlight frame={frame} /> : null}
    </div>
  );
};

export const Cards: FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      <Wall frame={frame} />
      {SHOTS.map((_, i) => (
        <Shot key={i} frame={frame} index={i} />
      ))}
    </AbsoluteFill>
  );
};
