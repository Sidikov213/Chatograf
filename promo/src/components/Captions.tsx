import type { FC } from 'react';
import { useCurrentFrame } from 'remotion';
import { C, CUT, E, FONT, clamp01 } from '../timeline';
import { CAPTIONS, we, ws } from '../vo';

// A caption comes in two frames before its first word and leaves when the next one is
// due, or soon after its last word when a pause follows. It never arrives ahead of the
// card it belongs to.
const LEAD = 2;
const LINGER = 9;
const NOT_BEFORE: Record<number, number> = { 39: CUT.awards - 1 };
const chunks = CAPTIONS.map((lines, i) => {
  const flat = lines.flat();
  const next = CAPTIONS[i + 1];
  const inF = Math.max(ws(flat[0][0]) - LEAD, NOT_BEFORE[flat[0][0]] ?? 0);
  // The last one leaves with the last card.
  const lastEnd = Math.min(we(flat[flat.length - 1][0]) + LINGER, CUT.privacy - 6);
  const outF = next ? Math.min(lastEnd, ws(next[0][0][0]) - LEAD) : lastEnd;
  return { lines, inF, outF, flat };
});

/** The centre line of the pill: it sits on the bottom edge of the screen and the cards. */
export const CAPTION_Y = 1436;

export const Captions: FC = () => {
  const frame = useCurrentFrame();
  const chunk = chunks.find((c) => frame >= c.inF && frame < c.outF);
  if (!chunk) return null;
  const k = E.back(clamp01((frame - chunk.inF) / 7));
  const fade = Math.min(clamp01((frame - chunk.inF + 1) / 3), clamp01((chunk.outF - frame) / 2));
  // The word being said: the last one that has started.
  let active = -1;
  for (const [idx] of chunk.flat) if (frame >= ws(idx) - 1) active = idx;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: CAPTION_Y, height: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          padding: '18px 22px',
          borderRadius: 36,
          background: C.white,
          boxShadow: '0 18px 50px rgba(8, 8, 40, 0.38), 0 0 0 2px rgba(20, 20, 43, 0.06)',
          opacity: fade,
          transform: `scale(${0.9 + 0.1 * k})`,
          fontFamily: FONT.text,
          fontWeight: 800,
          fontSize: 58,
          lineHeight: 1.16,
          letterSpacing: '-0.01em',
          whiteSpace: 'nowrap',
        }}
      >
        {chunk.lines.map((line, li) => (
          <div key={li} style={{ display: 'flex', gap: 2 }}>
            {line.map(([idx, text]) => {
              const on = idx === active;
              const said = idx < active;
              return (
                <span
                  key={idx}
                  style={{
                    padding: '2px 13px 6px',
                    borderRadius: 16,
                    background: on ? C.blue : 'transparent',
                    color: on ? C.white : said ? C.ink : 'rgba(20, 20, 43, 0.42)',
                  }}
                >
                  {text}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
