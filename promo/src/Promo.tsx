import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Captions } from './components/Captions';
import { FlashCut } from './components/FlashCut';
import { BrandTag } from './components/Logo';
import { loadFonts } from './fonts';
import { clearTextCache } from './product';
import { Cards } from './scenes/Cards';
import { Hook } from './scenes/Hook';
import { Outro } from './scenes/Outro';
import { Page } from './scenes/Page';
import { Privacy } from './scenes/Privacy';
import { CUT, TOTAL, VO_AT, vf } from './timeline';
import { WORDS } from './vo';

const VO_END = vf(WORDS[WORDS.length - 1].e);

// The music stays well under the voice (10-11 LU; 14 dB and more where speech lives), opens up in the second after the
// last word and fades with the picture. The track's own drop is 3.4 LU louder than what
// comes before it; a little of that is taken back so the voice keeps its lead.
const music = (f: number) =>
  interpolate(f, [0, 3, 8, 15, CUT.wall - 6, CUT.wall + 4, VO_END - 4, VO_END + 12, TOTAL - 24, TOTAL - 1], [0, 0.32, 0.32, 0.19, 0.19, 0.145, 0.145, 0.36, 0.36, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export const Promo: FC<{ bgm?: boolean }> = ({ bgm = true }) => {
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => {
      // Card text is measured once and remembered: forget what was measured before the fonts came.
      clearTextCache();
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);

  return (
    <AbsoluteFill style={{ background: '#0D0D1F' }}>
      {ready ? (
        <>
          {frame >= CUT.wall && frame < CUT.privacy + 2 ? <Cards /> : null}
          {frame >= CUT.privacy - 7 && frame < CUT.outro + 4 ? <Privacy /> : null}
          {frame >= CUT.page && frame < CUT.wall ? <Page /> : null}
          <BrandTag />
          {frame < CUT.page + 16 ? <Hook /> : null}
          {frame >= CUT.outro - 8 ? <Outro /> : null}
          <Captions />
          <Sequence from={CUT.wall - 4} durationInFrames={11}>
            <FlashCut duration={11} />
          </Sequence>
        </>
      ) : null}
      <Sequence from={VO_AT}>
        <Audio src={staticFile('audio/vo.wav')} />
      </Sequence>
      {bgm ? <Audio src={staticFile('audio/bgm.wav')} volume={music} /> : null}
    </AbsoluteFill>
  );
};
