import { type GridPoint, type RouteFrame, routeFrame } from './geometry';
import { mulberry32 } from './drawings/abstract';

/* Grid pulses: lines on the fixed viewport grid that start up or down a side margin beside the /portfolio
   cards, then run across (often in behind the cards) and up or down again. Each owns a
   window of page scroll: it drafts with its marker leading, holds briefly, then fades out. A few overlap at
   once. Entirely scroll-linked; nothing runs on a timer. */

export const PULSE_SEED = 52;
/** /services uses its own seed so its pulses differ from /portfolio's. */
export const SERVICES_PULSE_SEED = 2001;
/**
 * About one pulse per this many px of the card grid's scroll range. Windows are a fixed number of steps
 * long, so this also sets how much scroll each pulse takes to draft (180px slowed by 15%).
 */
export const PULSE_SPACING = 207;

// Shares of a pulse's window: draft, then hold, then fade over the rest.
const DRAFT_END = 0.45;
const FADE_START = 0.6;
// Each window lasts this many start-to-start steps, so about three overlap at once (never more than four).
const WINDOW_STEPS = 3;
// Random delay added to each start, as a share of a step, so pulses don't start in lockstep.
const JITTER = 0.5;
// Keep pulses below the sticky header (about 2.4 cells).
const TOP_ROW = 3;
// Chance an across run heads in behind the cards rather than back toward the page edge.
const INWARD_CHANCE = 0.45;
// Chance of a fourth segment (a second run across).
const FOURTH_SEGMENT_CHANCE = 0.4;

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

export interface PulseOptions {
  /**
   * Whether pulses may run in behind the content (default true). /portfolio's cards have a background that
   * covers them; /services rows are bare text, so there every point stays in the side margins, at least one
   * cell short of the content edge.
   */
  crossings?: boolean;
}

export function generatePulses(
  seed: number,
  { cols, rows, rangeStart, rangeEnd, content }: PulseLayout,
  { crossings = true }: PulseOptions = {},
): Pulse[] {
  const random = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const range = rangeEnd - rangeStart;
  if (!(range > 0)) return [];
  const count = Math.max(1, Math.round(range / PULSE_SPACING));
  // Steps sized so the last window, with its jitter, still ends inside the range.
  const step = range / (count - 1 + WINDOW_STEPS + JITTER);

  // Points stay one cell in from the viewport edges so markers are never cut off: columns 1 to cols - 1.
  const minCol = 1;
  const maxCol = cols - 1;
  // Side margins, at least one cell wide so a start has somewhere to sit.
  const [contentLeft, contentRight] = content ?? [2, cols - 2];
  const leftMargin: [number, number] = crossings
    ? [minCol, Math.max(minCol + 1, Math.min(contentLeft, maxCol))]
    : [minCol, contentLeft - 1];
  const rightMargin: [number, number] = crossings
    ? [Math.min(maxCol - 1, Math.max(minCol, contentRight)), maxCol]
    : [contentRight + 1, maxCol];
  const bottomRow = rows - 1;
  // Without crossings a margin may be too narrow to hold a pulse; use only the ones that fit.
  const leftFits = leftMargin[1] >= leftMargin[0];
  const rightFits = rightMargin[1] >= rightMargin[0];
  if (!leftFits && !rightFits) return [];

  const pulses: Pulse[] = [];
  // Alternate sides, starting from a random one.
  const firstLeft = random() < 0.5;
  for (let i = 0; i < count; i++) {
    const alternate = (i % 2 === 0) === firstLeft;
    const left = leftFits && rightFits ? alternate : leftFits;
    const [lo, hi] = left ? leftMargin : rightMargin;
    const inward = left ? 1 : -1;

    // Start toward the margin's inner edge (beside the cards) when it's wide enough, so a run back toward
    // the page edge fits. The inner edge is `hi` for the left margin and `lo` for the right.
    const wide = hi - lo >= 3;
    let c = !crossings ? int(lo, hi) : left ? int(wide ? lo + 3 : lo, hi) : int(lo, wide ? hi - 3 : hi);
    let r = int(TOP_ROW, bottomRow);
    const points: GridPoint[] = [[c, r]];
    let down = r < (TOP_ROW + bottomRow) / 2;

    // Up or down, across, up or down, and sometimes across again.
    const segmentCount = random() < FOURTH_SEGMENT_CHANCE ? 4 : 3;
    for (let seg = 0; seg < segmentCount; seg++) {
      if (seg % 2 === 0) {
        // Up or down, turning back at the top or bottom edge: 4 to 8 cells in a margin, and a briefer
        // 2 to 4 behind the cards.
        const inMargin = !crossings || c <= contentLeft || c >= contentRight;
        const length = inMargin ? int(4, 8) : int(2, 4);
        let next = down ? r + length : r - length;
        if (next > bottomRow || next < TOP_ROW) {
          down = !down;
          next = down ? Math.min(bottomRow, r + length) : Math.max(TOP_ROW, r - length);
        }
        r = next;
      } else if (!crossings) {
        // Across up to 3 to 7 cells, either way, but never out of the margin; stop if it has no room.
        const room = (d: number) => (d > 0 ? hi - c : c - lo);
        let dir = random() < 0.5 ? 1 : -1;
        if (room(dir) < 1) dir = -dir;
        if (room(dir) < 1) break;
        c += dir * Math.min(int(3, 7), room(dir));
      } else {
        // Across 3 to 7 cells: in behind the cards, or back toward the page edge when there's room.
        let length = int(3, 7);
        let dir = random() < INWARD_CHANCE ? inward : -inward;
        // Room toward the page edge; a shorter run there if needed, or inward if there's no room for 3.
        const room = (d: number) => (d > 0 ? maxCol - c : c - minCol);
        if (room(dir) < 3) dir = -dir;
        length = Math.min(length, room(dir));
        c += dir * length;
      }
      points.push([c, r]);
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
