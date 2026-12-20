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

/* Fixed stage. Drawings sit fixed in the viewport on the fixed plan-paper grid, whose lines start at the
   viewport's top-left corner. All positions below are viewport px; a "top" moves up (decreases) as you scroll. */

export function snap(value: number, cell = GRID_CELL, mode: 'round' | 'floor' | 'ceil' = 'round'): number {
  return Math[mode](value / cell) * cell;
}

/** How far an edge at `y` has travelled from `from` toward `to` (from > to), clamped to 0..1. */
export function bandProgress(y: number, from: number, to: number): number {
  if (from === to) return y <= to ? 1 : 0;
  return clamp01((from - y) / (from - to));
}

/**
 * Vertical stage position: where the placeholder sits (`offset` below its section top) once the section top
 * reaches the header, so the drawing settles over its own layout box. Pulled up to fit short viewports,
 * kept at least one cell below the header, and snapped to a grid line. Every section shares the same top
 * padding, so in practice all drawings share one stage line.
 */
export function stageTop(viewportHeight: number, height: number, headerBottom: number, offset: number, cell = GRID_CELL): number {
  const top = Math.max(headerBottom + cell, Math.min(headerBottom + offset, viewportHeight - height - cell));
  return snap(top, cell, 'ceil');
}

export interface StageInput {
  /** Top of the drawing's own section. */
  ownTop: number;
  /** Top of the next content block after the drawing's row, or null for the last drawing on the page. */
  nextTop: number | null;
  stageTop: number;
  stageBottom: number;
  headerBottom: number;
  viewportHeight: number;
  /** Starts (and ends) the fade-out this many px of scroll earlier. Default 0. */
  fadeLead?: number;
  /** Set for the hero drawing, which is visible from load and drafts as the hero scrolls away. */
  heroHeight?: number;
}

export interface StageFrame {
  /** Scroll share of the drafting timeline, 0..1. */
  scroll: number;
  opacity: number;
  /** True once the fade-out has begun. Drafting is always finished by then. */
  fading: boolean;
}

/** Minimum scroll distance a finished drawing holds at full opacity before it fades. */
export function minHold(viewportHeight: number, cell = GRID_CELL): number {
  return Math.max(cell * 6, viewportHeight * 0.2);
}

/** The hero's shorter hold, which gives its scroll-drafted interior more distance. */
export const HERO_HOLD = GRID_CELL * 4;

/**
 * Own-top value at which drafting should end: `preferred`, but early enough to hold the finished drawing
 * for `minHoldPx` before the fade starts. When space is short, the hold shrinks to at most half the distance
 * from `start` to the fade, so drafting keeps the other half; the fade itself is never delayed.
 */
function draftEnd(start: number, preferred: number, fadeStart: number, minHoldPx: number): number {
  const hold = Math.min(minHoldPx, (start - fadeStart) / 2);
  return Math.min(start, Math.max(preferred, fadeStart + hold));
}

export function stageFrame({
  ownTop,
  nextTop,
  stageTop: top,
  stageBottom: bottom,
  headerBottom,
  viewportHeight,
  fadeLead = 0,
  heroHeight,
}: StageInput): StageFrame {
  const band = bottom - top;
  // Fade out as the next content block crosses the stage; the last drawing holds.
  const fadeOut = nextTop === null ? 1 : 1 - bandProgress(nextTop, bottom + fadeLead, top + fadeLead);
  // Own-section top at which that fade begins. Drafting finishes, and holds, before then.
  const fadeStart = nextTop === null ? -Infinity : bottom + fadeLead - (nextTop - ownTop);

  if (heroHeight !== undefined) {
    // Normally drafting starts as the block's top reaches the viewport top (ownTop 0). If the next block is
    // already crossing the stage before then (a short header), finish the moment the fade begins.
    const start = Math.max(0, fadeStart);
    const end = draftEnd(start, -heroHeight / 2, fadeStart, HERO_HOLD);
    return { scroll: bandProgress(ownTop, start, end), opacity: fadeOut, fading: fadeOut < 1 };
  }

  const fadeIn = bandProgress(ownTop, bottom, top);
  const end = draftEnd(bottom, Math.max(top - band, headerBottom), fadeStart, minHold(viewportHeight));
  return { scroll: bandProgress(ownTop, bottom, end), opacity: Math.min(fadeIn, fadeOut), fading: fadeOut < 1 };
}

/* Drafting smoothing. The displayed drafting progress eases toward the scroll-derived target so a fast
   scroll plays out at a readable pace. Opacity is not smoothed. */

const SMOOTH_SECONDS = 0.8;
// Minimum speed (timeline units per second), so the exponential tail settles instead of crawling.
const SMOOTH_MIN_RATE = 0.12;
const SMOOTH_EPSILON = 0.001;

/** Moves `current` toward `target` over `dt` seconds; returns exactly `target` once within epsilon. */
export function approach(current: number, target: number, dt: number): number {
  const gap = target - current;
  if (Math.abs(gap) < SMOOTH_EPSILON) return target;
  // A missing, non-finite, or negative dt (e.g. a rAF shim without timestamps) counts as no time passed.
  if (!Number.isFinite(dt) || dt <= 0) return current;
  const step = Math.max(Math.abs(gap) * (1 - Math.exp(-dt / SMOOTH_SECONDS)), SMOOTH_MIN_RATE * dt);
  if (step >= Math.abs(gap) - SMOOTH_EPSILON) return target;
  return current + Math.sign(gap) * step;
}
