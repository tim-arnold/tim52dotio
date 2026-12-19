import { type Drawing, line, rect } from '../geometry';

// A wireframe of the tim52 home page: browser frame, nav, hero, headline, button, three cards.
export const heroDrawing: Drawing = {
  cols: 18,
  rows: 13,
  routes: [
    { points: rect(0, 0, 18, 13), window: [0, 0.22] },
    { points: line(0, 2, 18, 2), window: [0.22, 0.34] },
    { points: rect(1, 0.5, 3, 1.5), window: [0.26, 0.36] },
    { points: rect(2, 4, 16, 8), window: [0.32, 0.52] },
    { points: line(3, 5, 12, 5), window: [0.48, 0.6] },
    { points: rect(3, 6, 6, 7), window: [0.56, 0.68] },
    { points: rect(2, 9, 6, 12), window: [0.64, 0.82] },
    { points: rect(7, 9, 11, 12), window: [0.72, 0.9] },
    { points: rect(12, 9, 16, 12), window: [0.8, 1] },
  ],
};

export const HERO_LOAD_STEP = 0.22;
