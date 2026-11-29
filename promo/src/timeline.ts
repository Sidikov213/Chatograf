// One clock for the whole film. Two things drive it: the voice-over (word times from
// ElevenLabs, see vo.ts) and the music (130 BPM, cut so that its drop is on WALL).
// Scene changes sit on beats; what happens inside a scene follows the words.

import { Easing } from 'remotion';

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const TOTAL = 960;

/** The voice-over starts this many frames into the video. */
export const VO_AT = 10;
/** Voice-over seconds → video frame. */
export const vf = (sec: number) => Math.round(sec * FPS) + VO_AT;

const BEAT = (60 / 130) * FPS;
/** The frame the cards appear on; the music's drop is cut to land here (scripts/audio.mjs). */
export const WALL = 337;
/** Frame of the n-th beat counted from the drop; negative is before it. */
export const beat = (n: number) => Math.round(WALL + n * BEAT);

export const CUT = {
  // These two follow the voice, not the beat: the name comes 0.2 s after the question.
  wipe: 66, // the hook's yellow circle takes over the frame
  brand: 76, // logo, as the voice says the name
  page: beat(-14), // 143  the site
  chipA: beat(-11), // 185  result.json
  chipB: beat(-9), // 212  WhatsApp archive
  fly: beat(-7), // 240  the file goes to the drop zone
  land: beat(-6), // 254
  reading: beat(-4), // 282  "Читаем файл…"
  wall: WALL, // 337  all cards
  stage: beat(2), // 365  one card at a time
  who: beat(5), // 406
  speed: beat(8), // 448
  words: beat(11), // 489
  emoji: beat(13), // 517
  awards: beat(16), // 559
  privacy: beat(24), // 669
  outro: beat(33), // 794
} as const;

// Where one "screen" sits on the 1080 × 1920 stage: the site and the cards share it.
// Social apps cover the top ~220 px and the bottom ~420 px with their own controls,
// so nothing that has to be read goes there.
export const SCREEN = { x: 140, y: 110, w: 800, h: 1422, r: 44 };
export const SAFE = { top: 220, bottom: 1500 };

export const C = {
  blue: '#2B2BE8',
  coral: '#FF5A36',
  yellow: '#FFD43A',
  ink: '#14142B',
  paper: '#EEF0F7',
  lime: '#C6F35E',
  white: '#FFFFFF',
};

export const FONT = {
  display: '"Unbounded", "Onest", sans-serif',
  text: '"Onest", sans-serif',
};

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A colour between two #RRGGBB colours. */
export const mix = (a: string, b: string, t: number) => {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(ch(a, i), ch(b, i), t))).join(', ')})`;
};

export const E = {
  linear: (x: number) => x,
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  expo: (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  /** Playful overshoot (about 8% past the target). */
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
  /** A softer overshoot for lists. */
  soft: Easing.bezier(0.3, 1.18, 0.5, 1),
  /** Falls: slow start, fast landing. */
  fall: Easing.bezier(0.5, 0, 0.8, 0.75),
};

/** 0 → 1 over [start, start + dur] frames. */
export const p = (frame: number, start: number, dur: number, ease: (x: number) => number = E.out) => ease(clamp01((frame - start) / dur));
