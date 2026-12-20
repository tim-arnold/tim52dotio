import { type GridPoint, type RouteFrame, routeFrame } from './geometry';
import { mulberry32 } from './drawings/abstract';

/* Grid pulses: occasional single lines that run across the fixed viewport grid behind the /portfolio
   cards, then up or down, then sometimes across again. Each owns a window of page scroll: it drafts with
   its marker leading, holds briefly, then fades out. Entirely scroll-linked; nothing runs on a timer. */

export const PULSE_SEED = 52;
/** About one pulse per this many px of the card grid's scroll range. */
export const PULSE_SPACING = 360;

// Shares of a pulse's window: draft, then hold, then fade over the rest.
const DRAFT_END = 0.45;
const FADE_START = 0.6;
// Share of each slot a pulse occupies, so windows never overlap.
const WINDOW_SHARE = 0.8;
// Keep pulses below the sticky header (about 2.4 cells) and off the bottom edge.
const TOP_ROW = 3;

export interface PulseLayout {
  /** Whole grid cells in the viewport. */
  cols: number;
  rows: number;
  /** Page scroll range (px) over which the card grid is on screen. */
  rangeStart: number;
  rangeEnd: number;
  /** Columns spanned by the card grid; pulses turn in the side margins outside it, where they show. */
  content?: readonly [number, number];
}

export interface Pulse {
  readonly points: readonly GridPoint[];
  readonly window: readonly [number, number];
}

// Narrowest side margin (cells) worth turning in; narrower margins fall back to anywhere on the grid.
const MIN_MARGIN = 3;

export function generatePulses(seed: number, { cols, rows, rangeStart, rangeEnd, content }: PulseLayout): Pulse[] {
  const random = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const range = rangeEnd - rangeStart;
  if (!(range > 0)) return [];
  const count = Math.max(1, Math.round(range / PULSE_SPACING));
  const slot = range / count;

  // Moves `from` by `length` toward whichever side has room (preferring `dir`), staying within [min, max].
  const move = (from: number, length: number, min: number, max: number, dir: number) => {
    const room = (d: number) => (d > 0 ? max - from : from - min);
    const d = room(dir) >= length || room(dir) >= room(-dir) ? dir : -dir;
    return from + d * Math.min(length, room(d));
  };
  const sign = () => (random() < 0.5 ? -1 : 1);

  const pulses: Pulse[] = [];
  for (let i = 0; i < count; i++) {
    const r0 = int(TOP_ROW, rows - 2);
    const r1 = move(r0, int(2, 6), TOP_ROW, rows - 1, sign());
    let c0: number;
    let c1: number;
    let inward: number;
    if (content && content[0] >= MIN_MARGIN && cols - content[1] >= MIN_MARGIN) {
      // Across and the turn up or down both happen in one side margin; the last leg runs in behind the cards.
      const left = random() < 0.5;
      const [lo, hi] = left ? [0, content[0]] : [content[1], cols];
      c0 = int(lo, hi);
      c1 = int(lo, hi - 1);
      if (c1 >= c0) c1++;
      inward = left ? 1 : -1;
    } else {
      c0 = int(0, cols);
      c1 = move(c0, int(4, 12), 0, cols, sign());
      inward = c1 > c0 ? 1 : -1;
    }
    const points: GridPoint[] = [[c0, r0], [c1, r0], [c1, r1]];
    if (random() < 0.6) points.push([move(c1, int(3, 10), 0, cols, inward), r1]);

    const length = slot * WINDOW_SHARE;
    const start = rangeStart + i * slot + random() * (slot - length);
    pulses.push({ points, window: [start, start + length] });
  }
  return pulses;
}

export interface PulseFrame {
  opacity: number;
  route: RouteFrame;
}

/** A pulse's state at a page scroll position. Pure, so scrolling back rewinds it. */
export function pulseFrame(pulse: Pulse, scrollY: number): PulseFrame {
  const [start, end] = pulse.window;
  const t = (scrollY - start) / (end - start);
  const progress = Math.min(1, Math.max(0, t / DRAFT_END));
  const route = routeFrame({ points: pulse.points, window: [0, 1] }, progress);
  if (t <= 0 || t >= 1) return { opacity: 0, route };
  const opacity = t <= FADE_START ? 1 : 1 - (t - FADE_START) / (1 - FADE_START);
  return { opacity, route };
}
