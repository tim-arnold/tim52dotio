import { type GridPoint, type RouteFrame, routeFrame } from './geometry';
import { mulberry32 } from './drawings/abstract';

/* Grid pulses: lines that run up and down the fixed viewport grid in the side margins beside the
   /portfolio cards, with short hops across and an occasional brief run in behind the cards. Each owns a
   window of page scroll: it drafts with its marker leading, holds briefly, then fades out. A few overlap at
   once. Entirely scroll-linked; nothing runs on a timer. */

export const PULSE_SEED = 52;
/** About one pulse per this many px of the card grid's scroll range. */
export const PULSE_SPACING = 180;

// Shares of a pulse's window: draft, then hold, then fade over the rest.
const DRAFT_END = 0.45;
const FADE_START = 0.6;
// Each window lasts this many start-to-start steps, so about three overlap at once (never more than four).
const WINDOW_STEPS = 3;
// Random delay added to each start, as a share of a step, so pulses don't start in lockstep.
const JITTER = 0.5;
// Keep pulses below the sticky header (about 2.4 cells).
const TOP_ROW = 3;
// Share of pulses that end with a brief run in behind the cards.
const CROSSING_CHANCE = 0.3;

export interface PulseLayout {
  /** Whole grid cells in the viewport. */
  cols: number;
  rows: number;
  /** Page scroll range (px) over which the card grid is on screen. */
  rangeStart: number;
  rangeEnd: number;
  /**
   * Columns spanned by the card grid, snapped outward to cells. Pulses run up and down in the side margins
   * outside it. Defaults to leaving two-cell margins.
   */
  content?: readonly [number, number];
}

export interface Pulse {
  readonly points: readonly GridPoint[];
  readonly window: readonly [number, number];
}

export function generatePulses(seed: number, { cols, rows, rangeStart, rangeEnd, content }: PulseLayout): Pulse[] {
  const random = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const range = rangeEnd - rangeStart;
  if (!(range > 0)) return [];
  const count = Math.max(1, Math.round(range / PULSE_SPACING));
  // Steps sized so the last window, with its jitter, still ends inside the range.
  const step = range / (count - 1 + WINDOW_STEPS + JITTER);

  // Side margins, at least one cell wide so a hop has somewhere to go.
  const [contentLeft, contentRight] = content ?? [2, cols - 2];
  const leftMargin: [number, number] = [0, Math.max(1, Math.min(contentLeft, cols))];
  const rightMargin: [number, number] = [Math.min(cols - 1, Math.max(0, contentRight)), cols];
  const bottomRow = rows - 1;

  const pulses: Pulse[] = [];
  for (let i = 0; i < count; i++) {
    // Alternate sides, with a random first side.
    const left = (i + (random() < 0.5 ? 0 : 1)) % 2 === 0;
    const [lo, hi] = left ? leftMargin : rightMargin;

    let c = int(lo, hi);
    let r = int(TOP_ROW, bottomRow);
    const points: GridPoint[] = [[c, r]];
    let down = r < (TOP_ROW + bottomRow) / 2;
    const runs = int(2, 3);
    for (let run = 0; run < runs; run++) {
      // Up or down 3 to 8 cells, turning back at the top or bottom edge.
      const length = int(3, 8);
      let next = down ? r + length : r - length;
      if (next > bottomRow || next < TOP_ROW) {
        down = !down;
        next = down ? Math.min(bottomRow, r + length) : Math.max(TOP_ROW, r - length);
      }
      if (next !== r) {
        r = next;
        points.push([c, r]);
      }
      if (run < runs - 1) {
        // A short hop across, one or two cells, staying in the margin.
        const hop = int(1, 2) * (random() < 0.5 ? -1 : 1);
        const to = Math.min(hi, Math.max(lo, c + hop >= lo && c + hop <= hi ? c + hop : c - hop));
        if (to !== c) {
          c = to;
          points.push([c, r]);
        }
      }
    }
    if (random() < CROSSING_CHANCE) {
      // Occasionally a brief run in behind the cards, 2 to 4 cells past their edge.
      const past = int(2, 4);
      const to = left ? Math.min(cols, contentLeft + past) : Math.max(0, contentRight - past);
      if (to !== c) points.push([to, r]);
    }

    const start = rangeStart + (i + random() * JITTER) * step;
    pulses.push({ points, window: [start, start + WINDOW_STEPS * step] });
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
