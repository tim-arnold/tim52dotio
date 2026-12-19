export const GRID_CELL = 28;

export type GridPoint = readonly [number, number];
export type Px = readonly [number, number];
export type TimeWindow = readonly [number, number];

export interface Route {
  readonly points: readonly GridPoint[];
  readonly window: TimeWindow;
}

export interface Drawing {
  readonly cols: number;
  readonly rows: number;
  readonly routes: readonly Route[];
}

export interface RouteFrame {
  length: number;
  dashOffset: number;
  marker: Px;
  visible: boolean;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function rect(x1: number, y1: number, x2: number, y2: number): GridPoint[] {
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]];
}

export function line(x1: number, y1: number, x2: number, y2: number): GridPoint[] {
  return [[x1, y1], [x2, y2]];
}

export function toPixels(points: readonly GridPoint[], cell = GRID_CELL): Px[] {
  return points.map(([c, r]) => [c * cell, r * cell] as const);
}

function segmentLengths(px: readonly Px[]): number[] {
  const lengths: number[] = [];
  for (let i = 1; i < px.length; i++) {
    lengths.push(Math.hypot(px[i][0] - px[i - 1][0], px[i][1] - px[i - 1][1]));
  }
  return lengths;
}

export function pathLength(px: readonly Px[]): number {
  return segmentLengths(px).reduce((sum, l) => sum + l, 0);
}

export function pointAt(px: readonly Px[], distance: number): Px {
  if (px.length === 0) throw new Error('Path has no points');
  if (distance <= 0 || px.length === 1) return px[0];
  const lengths = segmentLengths(px);
  let travelled = 0;
  for (let i = 0; i < lengths.length; i++) {
    if (distance <= travelled + lengths[i]) {
      const f = lengths[i] === 0 ? 0 : (distance - travelled) / lengths[i];
      const [ax, ay] = px[i];
      const [bx, by] = px[i + 1];
      return [ax + (bx - ax) * f, ay + (by - ay) * f];
    }
    travelled += lengths[i];
  }
  return px[px.length - 1];
}

export function pathData(px: readonly Px[]): string {
  return px.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
}

export function windowProgress([start, end]: TimeWindow, t: number): number {
  if (!(end > start)) throw new Error(`Invalid window [${start}, ${end}]`);
  return clamp01((t - start) / (end - start));
}

/** Overall drawing progress: `loadStep` of the timeline plays on load, the rest on scroll. */
export function timeline(loadProgress: number, scrollProgress: number, loadStep: number): number {
  return loadStep * clamp01(loadProgress) + (1 - loadStep) * clamp01(scrollProgress);
}

export function routeFrame(route: Route, t: number, cell = GRID_CELL): RouteFrame {
  const px = toPixels(route.points, cell);
  const length = pathLength(px);
  const progress = windowProgress(route.window, t);
  const drawn = progress * length;
  return {
    length,
    dashOffset: length - drawn,
    marker: pointAt(px, drawn),
    visible: progress > 0,
  };
}
