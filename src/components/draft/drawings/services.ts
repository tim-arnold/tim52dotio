import { type Drawing, rect } from '../geometry';

// Four boxes joined by connectors: strategy → build → audit → support.
export const servicesDrawing: Drawing = {
  cols: 10,
  rows: 13,
  routes: [
    { points: rect(0, 0, 4, 2), window: [0, 0.2] },
    { points: [[4, 1], [8, 1], [8, 3]], window: [0.15, 0.3] },
    { points: rect(6, 3, 10, 5), window: [0.25, 0.45] },
    { points: [[8, 5], [8, 6], [2, 6], [2, 8]], window: [0.4, 0.55] },
    { points: rect(0, 8, 4, 10), window: [0.5, 0.7] },
    { points: [[4, 9], [8, 9], [8, 11]], window: [0.65, 0.8] },
    { points: rect(6, 11, 10, 13), window: [0.75, 1] },
  ],
};
