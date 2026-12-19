import { type Drawing, line, rect } from '../geometry';

// Three offset browser frames, back to front.
export const workDrawing: Drawing = {
  cols: 14,
  rows: 11,
  routes: [
    { points: rect(4, 0, 14, 7), window: [0, 0.25] },
    { points: line(4, 1, 14, 1), window: [0.2, 0.3] },
    { points: rect(2, 2, 12, 9), window: [0.3, 0.55] },
    { points: line(2, 3, 12, 3), window: [0.5, 0.6] },
    { points: rect(0, 4, 10, 11), window: [0.6, 0.85] },
    { points: line(0, 5, 10, 5), window: [0.8, 0.9] },
    { points: rect(1, 6, 5, 9), window: [0.85, 1] },
  ],
};
