import type { FC } from 'react';
import { Composition } from 'remotion';
import { Promo } from './Promo';
import { FPS, H, TOTAL, W } from './timeline';

export const Root: FC = () => (
  <Composition id="Promo" component={Promo} durationInFrames={TOTAL} fps={FPS} width={W} height={H} defaultProps={{ bgm: true }} />
);
