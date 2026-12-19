import { type Drawing, line } from '../geometry';

// Two speech bubbles, each with one line of "text".
export const chatDrawing: Drawing = {
  cols: 13,
  rows: 13,
  routes: [
    { points: [[0, 0], [9, 0], [9, 4], [3, 4], [2, 5], [2, 4], [0, 4], [0, 0]], window: [0, 0.4] },
    { points: line(1, 2, 7, 2), window: [0.3, 0.45] },
    { points: [[4, 7], [13, 7], [13, 11], [11, 11], [11, 12], [10, 11], [4, 11], [4, 7]], window: [0.5, 0.85] },
    { points: line(6, 9, 12, 9), window: [0.8, 1] },
  ],
};
