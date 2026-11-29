// Prepares the two audio tracks of the video.
//
//   node scripts/audio.mjs                      voice-over only
//   node scripts/audio.mjs path/to/cat-walk.mp3 voice-over and the music bed
//
// Voice-over: audio-src/vo-elevenlabs.mp3 (ElevenLabs, eleven_v4, voice "Alina") is brought
// to about -16 LUFS with a limiter; its timing is untouched, so src/vo.ts stays valid.
//
// Music: "Cat Walk" by Arulo (Mixkit Stock Music Free License). The file is not kept in
// this repository: the licence covers using the track in a video, not handing the track
// on by itself. Take it from https://assets.mixkit.co/music/371/371.mp3 and pass its path.
// The cut starts so that the track's drop (29.553 s) lands on the frame where the cards appear.

import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const promo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(promo, 'public', 'audio');
mkdirSync(out, { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });

// Keep in step with src/timeline.ts.
const FPS = 30;
const WALL_FRAME = 337;
const DROP_AT = 29.553; // seconds into the track
const TOTAL_FRAMES = 960;

ff([
  '-i', path.join(promo, 'audio-src', 'vo-elevenlabs.mp3'),
  '-af', 'highpass=f=70,volume=5.3dB,alimiter=limit=0.708:attack=3:release=60:level=false',
  '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le',
  path.join(out, 'vo.wav'),
]);
console.log('voice-over → public/audio/vo.wav');

const music = process.argv[2];
if (music) {
  if (!existsSync(music)) throw new Error('no such file: ' + music);
  const start = DROP_AT - WALL_FRAME / FPS;
  ff([
    '-i', music,
    '-ss', start.toFixed(3), '-t', (TOTAL_FRAMES / FPS + 0.5).toFixed(3),
    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le',
    path.join(out, 'bgm.wav'),
  ]);
  console.log(`music from ${start.toFixed(3)} s → public/audio/bgm.wav`);
} else {
  console.log('no music file given: the video renders with the voice-over only');
}
