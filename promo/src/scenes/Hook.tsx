// 0 – 157. The question from the site's own headline, word by word with the voice. The
// voice leaves a fifth of a second between the question and the name, so the question
// does not leave: the yellow circle of the cover card grows over the frame, the question
// shrinks into the corner and the name answers it underneath.

import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { AppIcon } from '../components/Logo';
import { Pop, Word } from '../components/Reveal';
import { C, CUT, E, FONT, H, clamp01, lerp, mix, p } from '../timeline';
import { ws } from '../vo';

const YELLOW = { x: 880, y: 450, r: 240 };
const CORAL = { x: 1010, y: 1560, r: 220 };
// Far enough to cover the corner furthest from the yellow circle.
const COVER_R = 1760;

// [frame the word comes in, text, is it the word to stress]. The last two words run a few
// frames ahead of the voice so that the whole question stands for a moment at full size.
const HOOK: Array<Array<[number, string, boolean]>> = [
  [[ws(0) - 2, 'Сколько', false], [ws(1) - 2, 'вы', false]],
  [[ws(2) - 2, 'наболтали', true]],
  [[ws(3) - 4, 'за', false], [ws(4) - 6, 'год?', false]],
];
const NAME = Array.from('Чатограф');
// The line under the name also runs a little ahead of the voice, more so towards its end,
// so that the last word can be read before the scene leaves.
const SAYS: Array<Array<[number, string]>> = [
  [[ws(6) - 2, 'считает'], [ws(7) - 3, 'итоги']],
  [[ws(8) - 4, 'вашего'], [ws(9) - 6, 'чата']],
];

export const Hook: FC = () => {
  const frame = useCurrentFrame();
  const wipe = p(frame, CUT.wipe, 12, E.inOut);
  // The circles are there from the first frame (it is what a feed shows before playing)
  // and swell into place.
  const r = lerp(YELLOW.r * lerp(0.62, 1, p(frame, 0, 24, E.back)), COVER_R, wipe);
  const coral = CORAL.r * lerp(0.62, 1, p(frame, 4, 24, E.back));
  const dots = lerp(0.4, 1, p(frame, 0, 20)) * (1 - wipe);
  // The question becomes a small line above the answer; its colours change sides as the
  // yellow passes behind it.
  const small = p(frame, CUT.wipe, 14, E.inOut);
  const tone = p(frame, CUT.wipe + 2, 7, E.linear);
  const ink = mix(C.white, C.ink, tone);
  const key = mix(C.yellow, C.blue, tone);
  // The whole scene is pushed up by the site at the end.
  const push = p(frame, CUT.page, 15, E.expo);

  return (
    <AbsoluteFill style={{ background: C.blue, overflow: 'hidden', transform: `translateY(${-push * H}px)` }}>
      <div style={{ position: 'absolute', left: YELLOW.x - r, top: YELLOW.y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: C.yellow }} />
      <div style={{ position: 'absolute', left: CORAL.x - coral, top: CORAL.y - coral, width: coral * 2, height: coral * 2, borderRadius: '50%', background: C.coral }} />
      {dots > 0
        ? Array.from({ length: 24 }, (_, i) => (
            <div key={i} style={{ position: 'absolute', left: 90 + (i % 6) * 44, top: 1494 + Math.floor(i / 6) * 44, width: 12, height: 12, borderRadius: 6, background: `rgba(255,255,255,${0.35 * dots})` }} />
          ))
        : null}

      <div style={{ position: 'absolute', left: 84, top: lerp(660, 300, small), transformOrigin: '0 0', transform: `scale(${lerp(1, 0.5, small)})` }}>
        <Pop at={-6} from={0.7} dy={16}>
          <div style={{ display: 'inline-block', padding: '14px 28px', borderRadius: 40, background: C.white, color: C.blue, fontFamily: FONT.text, fontWeight: 700, fontSize: 34, letterSpacing: '0.06em' }}>ИТОГИ ГОДА</div>
        </Pop>
        <div style={{ marginTop: 44, fontFamily: FONT.display, fontWeight: 900, fontSize: 118, lineHeight: 1.08, letterSpacing: '-0.02em' }}>
          {HOOK.map((line, i) => (
            <div key={i} style={{ whiteSpace: 'nowrap' }}>
              {line.map(([at, text, stress], j) => (
                <Word key={text} at={at} win={9} style={{ marginLeft: j ? '0.26em' : 0, color: stress ? key : ink }}>
                  {text}
                </Word>
              ))}
            </div>
          ))}
        </div>
      </div>

      {frame >= CUT.brand - 2 ? (
        <div style={{ position: 'absolute', left: 84, top: 640, color: C.ink }}>
          <Pop at={CUT.brand} win={14} from={0.5} dy={0} style={{ transformOrigin: '0 50%' }}>
            <AppIcon size={184} />
          </Pop>
          <div style={{ marginTop: 34, fontFamily: FONT.display, fontWeight: 800, fontSize: 122, lineHeight: 1.15, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
            {NAME.map((ch, i) => {
              const k = p(frame, CUT.brand + 3 + i * 1.6, 10);
              return (
                <span key={i} style={{ display: 'inline-block', opacity: clamp01(k * 1.6), transform: `translateY(${(1 - k) * 34}px)` }}>
                  {ch}
                </span>
              );
            })}
          </div>
          <div style={{ marginTop: 22, fontFamily: FONT.text, fontWeight: 700, fontSize: 78, lineHeight: 1.16 }}>
            {SAYS.map((line, i) => (
              <div key={i} style={{ whiteSpace: 'nowrap' }}>
                {line.map(([at, text], j) => (
                  <Word key={text} at={at} win={12} dy={26} blur={9} style={{ marginLeft: j ? '0.26em' : 0 }}>
                    {text}
                  </Word>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
