import { useLayoutEffect, useRef } from 'react';
import type { CSSProperties, FC } from 'react';
import { getSlide, renderSlide } from '../product';

/**
 * One story card, painted by the product's drawing code at card time `t` (seconds).
 * `px` is the canvas resolution; it may be larger than `width` when the card is shown enlarged.
 */
export const Card: FC<{ id: string; t: number; width: number; px?: number; style?: CSSProperties }> = ({ id, t, width, px = width, style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current) renderSlide(ref.current, getSlide(id), t);
  }, [id, t, px]);
  return <canvas ref={ref} width={px} height={Math.round((px * 16) / 9)} style={{ display: 'block', width, height: Math.round((width * 16) / 9), ...style }} />;
};
