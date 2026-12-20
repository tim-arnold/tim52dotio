import { bandProgress, GRID_CELL, type Px, type Route, toPixels, pathLength, pointAt, windowProgress } from './geometry';

/* The /services diagram's header (ServicesDiagram.tsx): the two flow-chart boxes draft on load and finish on scroll like other
   staged drawings, but instead of fading as the first service row arrives, box 1 and its connector un-draw
   (reverse drafting, scroll-linked), leaving box 2 as the root of the margin chain. Box 2 also un-draws
   where it would sit over row text. Positions are viewport px on the fixed stage; pure, so unit-tested. */

/** Retraction runs while the first row's text travels the last 4 cells up to the drawing's bottom edge. */
export const INTRO_RETRACT_LEAD = GRID_CELL * 4;
/** The finished header holds this long (px of scroll) before it starts to retract, like the hero's hold. */
export const INTRO_HOLD = GRID_CELL * 4;

export interface IntroTiming {
  /** The header drawing's fixed stage, viewport px. */
  stageTop: number;
  stageBottom: number;
  /** Document top of the first service row's text. */
  textTop: number;
}

const retractStartScroll = ({ stageBottom, textTop }: IntroTiming) => textTop - (stageBottom + INTRO_RETRACT_LEAD);

/** Scroll share (0..1) of the header's drafting: from the top of the page until it holds before retracting. */
export function introProgress(scrollY: number, timing: IntroTiming): number {
  const end = retractStartScroll(timing) - INTRO_HOLD;
  if (end <= 0) return 1;
  return Math.min(1, Math.max(0, scrollY / end));
}

/** Retraction (0..1): from the row text reaching INTRO_RETRACT_LEAD below the drawing to reaching its bottom. */
export function introRetract(scrollY: number, timing: IntroTiming): number {
  return bandProgress(timing.textTop - scrollY, timing.stageBottom + INTRO_RETRACT_LEAD, timing.stageBottom);
}

/** Box 2 un-draws too when its left edge has less than a cell of clearance from the rightmost row text. */
export function shouldClearBox2(box2Left: number, textRight: number): boolean {
  return box2Left < textRight + GRID_CELL;
}

/** Retract windows (on the 0..1 retraction) per header route; box 2's is null when it stays. */
export function introRetractWindows(clearBox2: boolean): (readonly [number, number] | null)[] {
  return clearBox2
    ? [
        [0, 0.4],
        [0.3, 0.65],
        [0.6, 1],
      ]
    : [[0, 0.55], [0.45, 1], null];
}

/** Which end a route retracts from: box 1 and box 2 from their ends (reverse drafting), the connector from its start toward box 2. */
export const INTRO_RETRACT_FROM: ('start' | 'end')[] = ['end', 'start', 'end'];

export interface RetractFrame {
  length: number;
  /** Visible length. */
  drawn: number;
  dashArray: string;
  dashOffset: number;
  marker: Px;
  visible: boolean;
}

/**
 * A route drafted to `draw` (0..1 of its length), then retracted by `retract` (0..1). Retracting from the
 * end shrinks it back toward its start with the marker leading back; from the start erases it toward its
 * end, with the marker at the erasing front.
 */
export function partialFrame(route: Route, draw: number, retract: number, from: 'start' | 'end'): RetractFrame {
  const px = toPixels(route.points);
  const length = pathLength(px);
  let end = Math.min(1, Math.max(0, draw)) * length;
  let start = 0;
  const p = Math.min(1, Math.max(0, retract));
  if (from === 'end') end *= 1 - p;
  else start = Math.min(end, p * length);
  const drawn = Math.max(0, end - start);
  return {
    length,
    drawn,
    dashArray: start > 0 ? `0 ${start} ${drawn} ${length}` : `${length}`,
    dashOffset: start > 0 ? 0 : length - end,
    marker: pointAt(px, from === 'start' && start > 0 ? start : end),
    visible: drawn > 0,
  };
}

/** A route drafted to timeline `t` (through its own window), then retracted by `retract` over `window`. */
export function retractFrame(
  route: Route,
  t: number,
  retract: number,
  window: readonly [number, number] | null,
  from: 'start' | 'end',
): RetractFrame {
  return partialFrame(route, windowProgress(route.window, t), window ? windowProgress(window, retract) : 0, from);
}
