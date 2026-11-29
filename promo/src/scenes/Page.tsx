// 143 – 337. The real landing page at phone width. Two exports appear, one of them goes
// to the drop zone, and the page answers the way it does in the browser: the zone lights
// up while the file is over it, then the "reading the file" screen. The screenshots are
// made by scripts/capture.mjs; nothing on the page is redrawn here except the spinner,
// which has to turn.

import type { FC } from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { CHIP, FileChip } from '../components/FileChip';
import layout from '../generated/layout.json';
import { C, CUT, E, FPS, H, SCREEN, W, clamp01, lerp, p } from '../timeline';

const DPR = layout.view.dpr;
const K = SCREEN.w / W; // the screenshot is 1080 wide, the screen on the stage is 800
// How far the page is scrolled once the headline has been read: it stops just below it.
const SCROLL = Math.ceil(layout.h1.y + layout.h1.h) + 9;

// The drop zone on the stage, after the scroll.
const ZONE = {
  x: SCREEN.x + layout.drop.x * DPR * K,
  y: SCREEN.y + (layout.drop.y - SCROLL) * DPR * K,
  w: layout.drop.w * DPR * K,
  h: layout.drop.h * DPR * K,
};
const TARGET = { x: ZONE.x + ZONE.w / 2, y: ZONE.y + ZONE.h * 0.44 };
const HOVER_A = { x: 318, y: 262, rot: -5 };
const HOVER_B = { x: 752, y: 392, rot: 4 };
const FLIGHT = 12;
const TOUCH = CUT.fly + FLIGHT;

export const Page: FC = () => {
  const frame = useCurrentFrame();
  const enter = p(frame, CUT.page, 15, E.expo);
  const scroll = SCROLL * p(frame, CUT.page + 28, 32, E.inOut);
  // The page itself switches states at once; three or four frames keep the cut from popping.
  const over = p(frame, CUT.fly - 2, 3, E.linear);
  const reading = p(frame, CUT.reading - 6, 4, E.linear);

  // Chip A: pops in, hovers, then falls into the zone ("row-embed": it tips forward in
  // flight, lands a touch small and springs back).
  const air = 1 - p(frame, CUT.fly, FLIGHT, E.fall);
  const bobA = Math.sin(frame / 11) * 6 * air;
  const ax = lerp(TARGET.x, HOVER_A.x, air);
  const ay = lerp(TARGET.y, HOVER_A.y, air) + bobA;
  const lift = p(frame, CUT.fly - 4, 4);
  const press = frame < TOUCH ? lerp(1 + 0.06 * lift, 0.985, 1 - air) : lerp(0.985, 1, p(frame, TOUCH, 4));
  const gone = p(frame, CUT.reading - 11, 6, E.inOut);
  const aIn = p(frame, CUT.chipA, 12, E.back);
  const bIn = p(frame, CUT.chipB, 12, E.back);
  const bOut = p(frame, CUT.fly - 2, 10, E.inOut);
  const bobB = Math.sin(frame / 13 + 2) * 6;
  // The zone's border answers the landing.
  const ring = p(frame, TOUCH, 14);

  return (
    <AbsoluteFill style={{ background: C.blue, overflow: 'hidden', transform: `translateY(${(1 - enter) * H}px)` }}>
      <div style={{ position: 'absolute', left: -180, top: 1240, width: 620, height: 620, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
      <div style={{ position: 'absolute', left: 760, top: -120, width: 520, height: 520, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />

      <div
        style={{
          position: 'absolute',
          left: SCREEN.x,
          top: SCREEN.y,
          width: SCREEN.w,
          height: SCREEN.h,
          borderRadius: SCREEN.r,
          overflow: 'hidden',
          background: layout.background,
          boxShadow: '0 50px 130px rgba(6, 6, 60, 0.5), 0 0 0 3px rgba(255, 255, 255, 0.14)',
        }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `scale(${K})` }}>
          <Img src={staticFile('page/landing.png')} style={{ position: 'absolute', left: 0, top: -scroll * DPR, width: W, height: layout.landingHeight * DPR }} />
          {over > 0 ? (
            <Img
              src={staticFile('page/drop-over.png')}
              style={{ position: 'absolute', left: layout.dropClip.x * DPR, top: (layout.dropClip.y - scroll) * DPR, width: layout.dropClip.w * DPR, height: layout.dropClip.h * DPR, opacity: over }}
            />
          ) : null}
          {reading > 0 ? (
            <div style={{ position: 'absolute', inset: 0, opacity: reading }}>
              <Img src={staticFile('page/loading.png')} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
              <div
                style={{
                  position: 'absolute',
                  left: layout.spinner.x * DPR,
                  top: layout.spinner.y * DPR,
                  width: layout.spinner.w * DPR,
                  height: layout.spinner.h * DPR,
                  boxSizing: 'border-box',
                  borderRadius: '50%',
                  border: `${layout.spinnerStyle.border * DPR}px solid ${layout.spinnerStyle.track}`,
                  borderTopColor: layout.spinnerStyle.hot,
                  transform: `rotate(${(frame / FPS / 0.8) * 360}deg)`,
                }}
              />
            </div>
          ) : null}
        </div>
      </div>

      {ring > 0 && ring < 1 ? (
        <div
          style={{
            position: 'absolute',
            left: ZONE.x,
            top: ZONE.y,
            width: ZONE.w,
            height: ZONE.h,
            boxSizing: 'border-box',
            borderRadius: 30,
            border: `8px solid ${C.coral}`,
            opacity: 1 - ring,
            transform: `scale(${1 + 0.05 * ring})`,
          }}
        />
      ) : null}

      {frame >= CUT.chipB && bOut < 1 ? (
        <div
          style={{
            position: 'absolute',
            left: HOVER_B.x - CHIP.w / 2,
            top: HOVER_B.y - CHIP.h / 2 + bobB,
            opacity: clamp01((frame - CUT.chipB) / 4) * (1 - bOut),
            transform: `translate(${bOut * 90}px, ${(1 - bIn) * 40 - bOut * 30}px) rotate(${HOVER_B.rot + bOut * 7}deg) scale(${0.6 + 0.4 * bIn})`,
          }}
        >
          <FileChip name="Чат WhatsApp.zip" from="экспорт из WhatsApp" tint="#1FA855" />
        </div>
      ) : null}

      {frame >= CUT.chipA && gone < 1 ? (
        <div
          style={{
            position: 'absolute',
            left: ax - CHIP.w / 2,
            top: ay - CHIP.h / 2,
            opacity: clamp01((frame - CUT.chipA) / 4) * (1 - gone),
            transform: `perspective(900px) translateY(${(1 - aIn) * 40}px) rotate(${HOVER_A.rot * air}deg) rotateX(${16 * air * lift}deg) scale(${(0.6 + 0.4 * aIn) * press * (1 - 0.1 * gone)})`,
          }}
        >
          <FileChip name="result.json" from="экспорт из Telegram" tint="#2B9FE0" />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
