import { bandProgress, type GridPoint, type Route } from './geometry';

/* The /services margin chain: from the header's second flow-chart box, a trace runs down the right margin
   and one small box per service row drafts as that row scrolls past, each linked to the last by a vertical
   trace. Everything is on the fixed viewport grid, in cells. Pure, so it is unit-tested. */

export const CHAIN_BOX_WIDTH = 2;
// Gaps between boxes, in cells.
const MIN_GAP = 1;
const MAX_GAP = 3;
// Shares of each row's slice of the chain timeline: its connector drafts first, then its box.
const CONNECTOR_END = 0.4;
const BOX_START = 0.35;

export interface ChainLayout {
  /** Whole grid cells in the viewport. */
  cols: number;
  rows: number;
  /** First column right of the content (the service rows), snapped outward. */
  contentRight: number;
  /** The header's second box: its bottom edge row and its left and right columns, in viewport cells. */
  anchor: { row: number; left: number; right: number };
  /** Number of service rows. */
  count: number;
}

export interface ChainPlan {
  /** Connector then box for each row, in order, with windows on a 0..1 chain timeline. */
  routes: Route[];
  /** Boxes actually placed; fewer than the rows if the viewport is too short for all of them. */
  count: number;
  boxHeight: number;
  /** Rows spanned, top (the anchor) to bottom (the last box's bottom edge). */
  top: number;
  bottom: number;
}

/**
 * Lays out the chain, or returns null when the right margin can't hold a box with a cell to spare on each
 * side (narrower than 4 cells) or there are no rows.
 *
 * Boxes are 2 tall with 1 to 3 cells between them when they all fit below the anchor. If not, they drop to
 * 1 tall; if even that doesn't fit, the chain places as many as fit and the remaining rows get no box.
 * Positions never move, so nothing shifts on the grid as the page scrolls.
 */
export function planChain({ cols, rows, contentRight, anchor, count }: ChainLayout): ChainPlan | null {
  const lo = contentRight + 1;
  const hi = cols - 1 - CHAIN_BOX_WIDTH;
  if (count < 1 || hi < lo) return null;
  // Close to the content, two cells out when there's room.
  const x0 = Math.min(hi, lo + 1);
  const xc = x0 + CHAIN_BOX_WIDTH / 2;

  // The first trace drops from the box's bottom edge: straight down if the chain column is under the box,
  // otherwise down one cell, across, and down.
  const straight = xc > anchor.left && xc < anchor.right;
  const ax = Math.min(anchor.right - 1, Math.max(anchor.left + 1, xc));
  const firstTop = anchor.row + (straight ? 1 : 2);
  const space = rows - 1 - firstTop;

  const fit = (height: number, n: number) => {
    if (n === 1) return height <= space ? MIN_GAP : -1;
    const gap = Math.floor((space - n * height) / (n - 1));
    return gap >= MIN_GAP ? Math.min(MAX_GAP, gap) : -1;
  };
  let boxHeight = 2;
  let n = count;
  let gap = fit(2, n);
  if (gap < 0) {
    boxHeight = 1;
    gap = fit(1, n);
  }
  if (gap < 0) {
    gap = MIN_GAP;
    n = Math.floor((space + gap) / (boxHeight + gap));
    if (n < 1) return null;
  }

  const routes: Route[] = [];
  let previous: GridPoint[] = straight
    ? [[xc, anchor.row]]
    : [
        [ax, anchor.row],
        [ax, anchor.row + 1],
        [xc, anchor.row + 1],
      ];
  let bottom = anchor.row;
  for (let i = 0; i < n; i++) {
    const top = firstTop + i * (boxHeight + gap);
    bottom = top + boxHeight;
    const slice = (share: number) => (i + share) / n;
    routes.push({ points: [...previous, [xc, top]], window: [slice(0), slice(CONNECTOR_END)] });
    // The box starts where its connector lands, at its top center, and runs around back to it.
    routes.push({
      points: [
        [xc, top],
        [x0 + CHAIN_BOX_WIDTH, top],
        [x0 + CHAIN_BOX_WIDTH, bottom],
        [x0, bottom],
        [x0, top],
        [xc, top],
      ],
      window: [slice(BOX_START), slice(1)],
    });
    previous = [[xc, bottom]];
  }
  return { routes, count: n, boxHeight, top: anchor.row, bottom };
}

/** Chain timeline position (0..1) for a page scroll: each row's box gets an equal slice, filled over its window. */
export function chainTarget(scrollY: number, windows: readonly (readonly [number, number])[]): number {
  if (windows.length === 0) return 0;
  const filled = windows.reduce((sum, [start, end]) => sum + Math.min(1, Math.max(0, (scrollY - start) / (end - start))), 0);
  return filled / windows.length;
}

/** The whole chain fades out as the contact section's content top crosses the chain's band (viewport px). */
export function chainOpacity(contactTop: number, bandTop: number, bandBottom: number): number {
  return 1 - bandProgress(contactTop, bandBottom, bandTop);
}
