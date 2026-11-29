// 669 – 794. The one thing people ask before they hand over a chat. Type on the voice,
// then the figure that says it shortest.

import type { FC } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Pop, Word } from '../components/Reveal';
import { C, CUT, E, FONT, beat, p } from '../timeline';
import { ws } from '../vo';

const LINES: Array<{ color: string; words: Array<[number, string]> }> = [
  { color: C.white, words: [[46, 'Всё'], [47, 'считается']] },
  { color: C.white, words: [[48, 'прямо'], [49, 'в'], [50, 'браузере']] },
  { color: C.yellow, words: [[51, 'Переписка'], [52, 'никуда']] },
  { color: C.yellow, words: [[53, 'не'], [54, 'отправляется']] },
];
const STAT_AT = beat(29); // 739, as the second sentence starts

export const Privacy: FC = () => {
  const frame = useCurrentFrame();
  const enter = p(frame, CUT.privacy - 7, 7, E.linear);
  return (
    <AbsoluteFill style={{ background: '#0D0D1F', overflow: 'hidden', opacity: enter }}>
      <div style={{ position: 'absolute', left: 600, top: 1180, width: 760, height: 760, borderRadius: '50%', background: 'rgba(123, 108, 255, 0.16)' }} />
      <div style={{ position: 'absolute', left: 84, right: 84, top: 450 }}>
        <Pop at={CUT.privacy - 4} from={0.7} dy={16}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '14px 28px 14px 22px', borderRadius: 40, background: C.white, color: C.ink, fontFamily: FONT.text, fontWeight: 700, fontSize: 34, letterSpacing: '0.06em' }}>
            <svg viewBox="0 0 24 24" width={34} height={34}>
              <path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" />
              <rect x="4.5" y="10" width="15" height="11" rx="3" fill={C.ink} />
            </svg>
            ПРИВАТНОСТЬ
          </div>
        </Pop>
        <div style={{ marginTop: 56, fontFamily: FONT.display, fontWeight: 800, fontSize: 74, lineHeight: 1.24, letterSpacing: '-0.02em' }}>
          {LINES.map((line, i) => (
            <div key={i} style={{ whiteSpace: 'nowrap', color: line.color }}>
              {line.words.map(([idx, text], j) => (
                <Word key={idx} at={ws(idx) - 2} win={11} dy={48} blur={14} style={{ marginLeft: j ? '0.26em' : 0 }}>
                  {text}
                </Word>
              ))}
            </div>
          ))}
        </div>
        <Pop at={STAT_AT} win={13} from={0.8} dy={50} style={{ marginTop: 70 }}>
          <div style={{ padding: '38px 46px 34px', borderRadius: 44, background: 'rgba(255, 255, 255, 0.08)', boxShadow: 'inset 0 0 0 2px rgba(255, 255, 255, 0.14)', color: C.white }}>
            <div style={{ fontFamily: FONT.text, fontWeight: 600, fontSize: 40, color: 'rgba(255, 255, 255, 0.72)' }}>Отправлено на сервер</div>
            <div style={{ marginTop: 6, fontFamily: FONT.display, fontWeight: 900, fontSize: 136, lineHeight: 1.1, letterSpacing: '-0.02em', color: C.lime }}>0 байт</div>
          </div>
        </Pop>
      </div>
    </AbsoluteFill>
  );
};
