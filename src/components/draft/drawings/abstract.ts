import { type Drawing, type GridPoint, type Route, rect } from '../geometry';

// Abstract plan marks for the /portfolio and /services headers, 18 x 8 cells: a few rects and orthogonal polylines, generated from a
// fixed seed so the server and client render the same drawing for every visitor. Change the seed to redraw.
export const ABSTRACT_SEED = 52;
/** The /services header drawing uses its own seed so its marks differ from /portfolio's. */
export const SERVICES_ABSTRACT_SEED = 2001;
// Most of it drafts on load; the portfolio header is short, so little scroll is left before the cards arrive.
export const ABSTRACT_LOAD_STEP = 0.75;

const COLS = 18;
const ROWS = 8;

/** mulberry32: a tiny seeded PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function abstractDrawing(seed = ABSTRACT_SEED): Drawing {
  const random = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));

  const randomRect = (minSize: number, maxSize: number): GridPoint[] => {
    const w = int(minSize, maxSize);
    const h = int(minSize, Math.min(maxSize, ROWS));
    const x = int(0, COLS - w);
    const y = int(0, ROWS - h);
    return rect(x, y, x + w, y + h);
  };

  const polyline = (): GridPoint[] => {
    const points: GridPoint[] = [[int(0, COLS), int(0, ROWS)]];
    let horizontal = random() < 0.5;
    for (let i = int(2, 4); i > 0; i--) {
      const [c, r] = points[points.length - 1];
      const step = int(2, 6) * (random() < 0.5 ? -1 : 1);
      // Reverse the step if it would leave the drawing; skip it if both directions would.
      const pos = horizontal ? c : r;
      const limit = horizontal ? COLS : ROWS;
      const next = pos + step >= 0 && pos + step <= limit ? pos + step : pos - step;
      if (next >= 0 && next <= limit && next !== pos) {
        points.push(horizontal ? [next, r] : [c, next]);
      }
      horizontal = !horizontal;
    }
    return points.length >= 2 ? points : [points[0], [points[0][0] === 0 ? 1 : points[0][0] - 1, points[0][1]]];
  };

  // A large frame first; the rest alternate polylines and smaller rects.
  const shapes: GridPoint[][] = [randomRect(8, 12)];
  const count = int(6, 8);
  while (shapes.length < count) shapes.push(shapes.length % 2 ? polyline() : randomRect(2, 5));

  // Stagger evenly across the timeline, each overlapping the next by half a step; the last ends at 1.
  const step = 1 / shapes.length;
  const routes: Route[] = shapes.map((points, i) => {
    const start = i * step;
    return { points, window: [start, i === shapes.length - 1 ? 1 : Math.min(1, start + step * 1.5)] };
  });

  return { cols: COLS, rows: ROWS, routes };
}
