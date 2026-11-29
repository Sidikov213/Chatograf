// The cards in the film are not screenshots: this runs the product's own code (the demo
// chat, the statistics, the card drawing) and paints them frame by frame. Everything in
// it is a pure function of its input, so every render gives the same frames.

import { demoChat } from '../../src/core/demo.js';
import { analyze, defaultRange } from '../../src/core/analyze.js';
import { makeI18n } from '../../src/i18n/index.js';
import { buildSlides, renderSlide, FINAL } from '../../src/story/slides.js';
import { clearTextCache } from '../../src/story/draw.js';

/** The address printed on the cards, as on the live site. */
export const SITE = 'sidikov213.github.io/Chatograf';

type Slide = { id: string; dur: number; draw: (c: CanvasRenderingContext2D, t: number) => void };

let slides: Map<string, Slide> | null = null;

export const getSlide = (id: string): Slide => {
  if (!slides) {
    const L = makeI18n('ru');
    const chat = demoChat('ru');
    const stats = analyze(chat, defaultRange(chat));
    const list: Slide[] = buildSlides(stats, { L, nameOf: (i: number) => chat.participants[i].name, title: chat.title, site: SITE });
    slides = new Map(list.map((s) => [s.id, s]));
  }
  const slide = slides.get(id);
  if (!slide) throw new Error('no such card: ' + id);
  return slide;
};

export { renderSlide, clearTextCache, FINAL };
