import { type Drawing, line, rect } from '../geometry';

// An envelope: body, flap, and fold lines.
export const contactDrawing: Drawing = {
  cols: 12,
  rows: 8,
  routes: [
    { points: rect(0, 0, 12, 8), window: [0, 0.5] },
    { points: [[0, 0], [6, 4], [12, 0]], window: [0.45, 0.8] },
    { points: line(0, 8, 5, 4), window: [0.75, 0.9] },
    { points: line(12, 8, 7, 4), window: [0.85, 1] },
  ],
};
