import { bandProgress, type GridPoint, type Route } from './geometry';

/* The /services margin chain: from the header's second flow-chart box, small boxes draft down the right
   margin, one per service row, each linked to the last. Boxes are staggered left and right (seeded), and the
   chain un-draws behind the scroll: box n retracts, then its link to box n + 1, as box n + 2 drafts, so a
   few boxes are on screen at once and the chain reads as moving down the page. Everything is on the fixed
   viewport grid, in cells. Pure, so it is unit-tested. */

/** mulberry32: a tiny seeded PRNG returning floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed for the boxes' horizontal stagger. Change it to re-stagger. */
export const CHAIN_SEED = 2001;
const MAX_GAP = 3;

export interface ChainLayout {
  /** Whole grid cells in the viewport. */
  cols: number;
  rows: number;
  /**
   * Leftmost column a box or link may use, including the first link's start on box 2: the rightmost row
   * text (any bullet, title, or tagline line), snapped up to a cell, plus one cell of clearance.
   */
  minCol: number;
  /** The header's second box: its bottom edge row and its left and right columns, in viewport cells. */
  anchor: { row: number; left: number; right: number };
  /** Number of service rows. */
  count: number;
  seed?: number;
}

export interface ChainBox {
  x0: number;
  top: number;
  width: number;
  height: number;
}

export interface ChainPlan {
  /** Link then box for each row, in order. Route windows are unused (the schedule drives them). */
  routes: Route[];
  boxes: ChainBox[];
  /** Boxes actually placed; fewer than the rows if the viewport is too short for all of them. */
  count: number;
  /** Rows spanned, top (the anchor) to bottom (the last box's bottom edge). */
  top: number;
  bottom: number;
}

interface Mode {
  height: number;
  /** Links jog (down, across, down) between offset boxes; needs at least 2 rows between boxes. */
  jog: boolean;
}
// Preferred first: 2-tall boxes with jogging links, then 2-tall with straight links (gap 1), then 1-tall.
const MODES: Mode[] = [
  { height: 2, jog: true },
  { height: 2, jog: false },
  { height: 1, jog: true },
  { height: 1, jog: false },
];

const interior = (x0: number, width: number): [number, number] => [x0 + 1, x0 + width - 1];

/**
 * Lays out the chain, or returns null when the right margin can't hold a 3-wide box (the span from `minCol`
 * to one cell short of the viewport edge is under 3 cells) or there are no rows. Boxes are 4 wide where the
 * margin allows a 2-cell stagger, otherwise 3; where the margin is exactly 3 cells there's no room to
 * stagger, so the boxes line up. Positions never move.
 */
export function planChain({ cols, rows, minCol, anchor, count, seed = CHAIN_SEED }: ChainLayout): ChainPlan | null {
  const maxCol = cols - 1;
  const span = maxCol - minCol;
  if (count < 1 || span < 3) return null;
  const width = span >= 4 + 3 ? 4 : 3;
  const maxX0 = maxCol - width;

  for (const mode of MODES) {
    const random = mulberry32(seed);
    const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
    // Straight links need the boxes' interiors to overlap, which limits the stagger to width - 2.
    const maxStep = mode.jog ? 2 : width - 2;

    // Horizontal positions: a seeded walk, usually a step of 1 or 2 either way, sometimes none.
    const xs: number[] = [int(minCol, maxX0)];
    for (let i = 1; i < count; i++) {
      const prev = xs[i - 1];
      const steps: number[] = [];
      for (let d = -maxStep; d <= maxStep; d++) {
        if (prev + d >= minCol && prev + d <= maxX0 && (d !== 0 || random() < 0.25)) steps.push(d);
      }
      xs.push(prev + (steps.length ? steps[int(0, steps.length - 1)] : 0));
    }

    // Where each box's link lands on its top edge: its middle column in jog mode, so links between offset
    // boxes jog; in straight mode, a column its interior shares with the previous box.
    const home = (x0: number) => x0 + Math.floor(width / 2);
    // The first link drops straight from box 2's bottom edge where the first box's landing is under it,
    // else it elbows (down a cell, across, down).
    // Box 2's bottom-edge columns the first link may start from: inside the box and clear of the row text.
    const [aLo, aHi] = [Math.max(anchor.left + 1, minCol), anchor.right - 1];
    if (aLo > aHi) return null;
    const firstLanding = mode.jog ? home(xs[0]) : Math.min(interior(xs[0], width)[1], Math.max(aLo, interior(xs[0], width)[0]));
    const firstStraight = firstLanding >= aLo && firstLanding <= aHi;
    const firstTop = anchor.row + (firstStraight ? 1 : 2);
    const space = rows - 1 - firstTop;
    const minGap = mode.jog ? 2 : 1;
    let n = count;
    let gap = n === 1 ? minGap : Math.floor((space - n * mode.height) / (n - 1));
    if (n === 1 ? mode.height > space : gap < minGap) {
      if (mode !== MODES[MODES.length - 1]) continue;
      gap = minGap;
      n = Math.floor((space + gap) / (mode.height + gap));
      if (n < 1) return null;
    }
    gap = Math.min(MAX_GAP, gap);

    const boxes: ChainBox[] = xs.slice(0, n).map((x0, i) => ({
      x0,
      top: firstTop + i * (mode.height + gap),
      width,
      height: mode.height,
    }));

    const routes: Route[] = [];
    // Where the next link leaves from: a column on the previous element's bottom edge.
    let fromCol = firstStraight ? firstLanding : Math.min(aHi, Math.max(aLo, firstLanding));
    let fromRow = anchor.row;
    boxes.forEach((box, i) => {
      const [lo, hi] = interior(box.x0, box.width);
      let landing: number;
      if (i === 0) landing = firstLanding;
      else if (mode.jog) landing = home(box.x0);
      else landing = Math.max(lo, Math.min(hi, fromCol));
      const link: GridPoint[] =
        landing === fromCol
          ? [
              [fromCol, fromRow],
              [landing, box.top],
            ]
          : [
              [fromCol, fromRow],
              [fromCol, fromRow + 1],
              [landing, fromRow + 1],
              [landing, box.top],
            ];
      routes.push({ points: link, window: [0, 1] });
      const bottom = box.top + box.height;
      const right = box.x0 + box.width;
      routes.push({
        points: [
          [landing, box.top],
          [right, box.top],
          [right, bottom],
          [box.x0, bottom],
          [box.x0, box.top],
          [landing, box.top],
        ],
        window: [0, 1],
      });
      // The next link leaves from this box's bottom edge: from its landing column in jog mode, or from a
      // column shared with the next box in straight mode.
      const next = boxes[i + 1];
      fromCol = next && !mode.jog ? Math.max(lo, interior(next.x0, next.width)[0]) : landing;
      fromRow = bottom;
    });

    const last = boxes[boxes.length - 1];
    return { routes, boxes, count: n, top: anchor.row, bottom: last.top + last.height };
  }
  return null;
}

// Each row's box drafts as the row's top moves from 60% to 30% of the way down the viewport, cut short where
// the next row's window starts so rows draft one after another.
const ROW_START = 0.6;
const ROW_END = 0.3;
// Shares of a draft window: the link first, then the box.
const LINK_DRAW: [number, number] = [0, 0.4];
const BOX_DRAW: [number, number] = [0.35, 1];
// Shares of an un-draw window: the box retracts first, then its link to the next box.
const BOX_UNDRAW: [number, number] = [0, 0.6];
const LINK_UNDRAW: [number, number] = [0.5, 1];
/** A box un-draws while the box this many rows later drafts. */
export const CHAIN_UNDRAW_LAG = 2;

/** Page-scroll draft windows, one per row, from the rows' document tops. */
export function rowWindows(tops: readonly number[], viewportHeight: number): [number, number][] {
  return tops.map((top, i) => {
    const start = top - viewportHeight * ROW_START;
    const end = top - viewportHeight * ROW_END;
    const next = tops[i + 1];
    return [start, next === undefined ? end : Math.max(start + 1, Math.min(end, next - viewportHeight * ROW_START))];
  });
}

const progress = (y: number, [start, end]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (y - start) / (end - start)));
const share = (p: number, [a, b]: readonly [number, number]) => (p >= b ? 1 : p <= a ? 0 : (p - a) / (b - a));

export interface ChainRouteState {
  /** Drafted share, 0..1. */
  draw: number;
  /** Retracted share, 0..1 (boxes retract from their end, links from their start). */
  retract: number;
}

export interface ChainState {
  /** Header box 2's retraction (when it stays as the chain's root). */
  root: number;
  /** Per route, in plan order: link 0, box 0, link 1, box 1, ... */
  routes: ChainRouteState[];
}

/**
 * Chain state at a page scroll. Box i drafts in row i's window. It un-draws in row i + 2's window (box
 * first, then its link to box i + 1), and the header's box 2 counts as box -1. The last boxes have no later
 * row, so they hold until the contact section clears the chain. Pure, so scrolling back rewinds.
 */
export function chainState(scrollY: number, windows: readonly (readonly [number, number])[], count: number): ChainState {
  const undraw = (k: number) => {
    const w = windows[k + CHAIN_UNDRAW_LAG];
    return w ? progress(scrollY, w) : 0;
  };
  const routes: ChainRouteState[] = [];
  for (let i = 0; i < count; i++) {
    const p = progress(scrollY, windows[i]);
    routes.push({ draw: share(p, LINK_DRAW), retract: share(undraw(i - 1), LINK_UNDRAW) });
    routes.push({ draw: share(p, BOX_DRAW), retract: share(undraw(i), BOX_UNDRAW) });
  }
  return { root: share(undraw(-1), BOX_UNDRAW), routes };
}

/** The whole chain fades out as the contact section's content top crosses the chain's band (viewport px). */
export function chainOpacity(contactTop: number, bandTop: number, bandBottom: number): number {
  return 1 - bandProgress(contactTop, bandBottom, bandTop);
}
