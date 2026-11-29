// Joins the rendered picture with the rendered sound.
//
//   node scripts/master.mjs out/picture.mp4 out/mix.wav video/chatograph-promo.mp4
//
// Two reasons this is a step of its own. The sound is brought to the loudness social
// apps play at (about -14 LUFS, peaks held under -1.5 dB). And the sound is encoded here,
// from a WAV: an MP4 written by the renderer starts its AAC track with 42 ms of encoder
// padding that players do not skip, which puts every word and beat 42 ms late.

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const [picture, sound, out] = process.argv.slice(2);
if (!picture || !sound || !out) throw new Error('usage: master.mjs <picture.mp4> <sound.wav> <out.mp4>');

const TARGET = -14;
const loudness = (file, filter = 'anull') => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a', '-af', `${filter},ebur128=peak=true`, '-f', 'null', '-'], { encoding: 'utf8' });
  const tail = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  return { i: Number(/I:\s+(-?[\d.]+) LUFS/.exec(tail)[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(tail)[1]) };
};

const before = loudness(sound);
const gain = Math.max(0, Math.min(9, TARGET - before.i));
const chain = `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=3:release=50:level=false`;
mkdirSync(path.dirname(out), { recursive: true });
execFileSync(
  'ffmpeg',
  ['-hide_banner', '-loglevel', 'error', '-y', '-i', picture, '-i', sound, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-af', chain, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', out],
  { stdio: 'inherit' }
);
const after = loudness(out);
console.log(`${out}: ${before.i} LUFS → ${after.i} LUFS (gain ${gain.toFixed(1)} dB), true peak ${after.peak} dBFS`);
