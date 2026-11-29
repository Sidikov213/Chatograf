// 794 – 960. The end card, built in the order the voice gives it: the name (the mark
// shrinks into a lockup with the wordmark, after video-shotcraft's outro recipe), the
// invitation, the two reasons, the address. Then it stands still.

import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Mark } from '../components/Logo';
import { Pop, Word } from '../components/Reveal';
import { SITE } from '../product';
import { C, CUT, E, FONT, beat, clamp01, lerp, p } from '../timeline';
import { ws } from '../vo';

const T0 = CUT.outro;
const NAME = Array.from('Чатограф');
const MARK = 132;
const MARK_H = (MARK * 43) / 38;
const LOCK_Y = 430;
// The wordmark is 630 px wide at this size; the mark and the wordmark are centred as a pair.
const NAME_W = 630;
const LOCK_X = (1080 - (MARK + 30 + NAME_W)) / 2 + MARK / 2;

const HEAD: Array<Array<[number, string, string]>> = [
  [[55, 'Попробуйте', C.white]],
  [[56, 'на', C.white], [57, 'своём', C.white], [58, 'чате', C.yellow]],
];

export const Outro: FC = () => {
  const frame = useCurrentFrame();
  // The blue opens from the centre of the previous scene.
  const iris = p(frame, T0 - 7, 9, E.inOut);
  // The mark starts large in the middle of the frame and settles into the lockup.
  const shrink = p(frame, T0, 16, E.inOut);
  // The brake: a few percent past the target and back.
  const brake = Math.sin(clamp01((frame - T0 - 14) / 9) * Math.PI) * 0.06;
  const scale = lerp(4.2, 1, shrink) + brake;
  const shift = p(frame, T0 + 18, 13, E.inOut);
  const x = lerp(540, LOCK_X, shift);
  const y = lerp(900, LOCK_Y, shrink);
  const yellow = 210 * p(frame, T0 + 2, 26, E.back);
  const coral = 220 * p(frame, T0 + 7, 26, E.back);

  return (
    <AbsoluteFill style={{ overflow: 'hidden', clipPath: `circle(${iris * 1250}px at 540px 960px)` }}>
      <AbsoluteFill style={{ background: C.blue }} />
      <div style={{ position: 'absolute', left: 1010 - yellow, top: 90 - yellow, width: yellow * 2, height: yellow * 2, borderRadius: '50%', background: C.yellow }} />
      <div style={{ position: 'absolute', left: 1010 - coral, top: 1660 - coral, width: coral * 2, height: coral * 2, borderRadius: '50%', background: C.coral }} />

      <div style={{ position: 'absolute', left: x - MARK / 2, top: y - MARK_H / 2, transform: `scale(${scale})`, opacity: clamp01((frame - T0 + 2) / 3) }}>
        <Mark size={MARK} />
      </div>
      <div style={{ position: 'absolute', left: LOCK_X + MARK / 2 + 30, top: LOCK_Y - 60, fontFamily: FONT.display, fontWeight: 800, fontSize: 96, lineHeight: 1.2, letterSpacing: '-0.02em', color: C.white, whiteSpace: 'nowrap' }}>
        {NAME.map((ch, i) => {
          // The letters wait until the mark has made room for them.
          const k = p(frame, T0 + 27 + i * 2, 9);
          return (
            <span key={i} style={{ display: 'inline-block', opacity: k, transform: `translateX(${(1 - k) * 14}px)` }}>
              {ch}
            </span>
          );
        })}
      </div>

      <div style={{ position: 'absolute', left: 84, right: 84, top: 640, fontFamily: FONT.display, fontWeight: 900, fontSize: 96, lineHeight: 1.16, letterSpacing: '-0.02em' }}>
        {HEAD.map((line, i) => (
          <div key={i} style={{ whiteSpace: 'nowrap' }}>
            {line.map(([idx, text, color], j) => (
              <Word key={idx} at={Math.max(ws(idx) - 2, T0 + 12)} win={11} dy={52} blur={14} style={{ marginLeft: j ? '0.26em' : 0, color }}>
                {text}
              </Word>
            ))}
          </div>
        ))}
      </div>

      <div style={{ position: 'absolute', left: 84, top: 940, display: 'flex', gap: 20, fontFamily: FONT.text, fontWeight: 800, fontSize: 48, color: C.ink, whiteSpace: 'nowrap' }}>
        <Pop at={ws(59) - 2} from={0.6} dy={24}>
          <div style={{ padding: '20px 38px 24px', borderRadius: 60, background: C.yellow }}>Бесплатно</div>
        </Pop>
        <Pop at={ws(61) - 2} from={0.6} dy={24}>
          <div style={{ padding: '20px 38px 24px', borderRadius: 60, background: C.white }}>Без регистрации</div>
        </Pop>
      </div>

      <Pop at={beat(40)} win={14} from={0.8} dy={50} style={{ position: 'absolute', left: 84, right: 84, top: 1140 }}>
        <div style={{ padding: '46px 20px 52px', borderRadius: 44, background: C.white, textAlign: 'center', boxShadow: '0 30px 80px rgba(6, 6, 60, 0.4)' }}>
          <div style={{ fontFamily: FONT.text, fontWeight: 600, fontSize: 36, color: '#5B5E7A' }}>Откройте в браузере</div>
          <div style={{ marginTop: 16, fontFamily: FONT.display, fontWeight: 700, fontSize: 43, letterSpacing: '-0.01em', color: C.blue, whiteSpace: 'nowrap' }}>{SITE}</div>
        </div>
      </Pop>
    </AbsoluteFill>
  );
};
