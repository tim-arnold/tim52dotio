import { type Drawing, rect } from '../geometry';

// The /services header: two flow-chart boxes in the home services drawing's style, joined by a connector.
// ServicesDiagram stages it and continues the margin chain from the bottom of the second box.
export const servicesIntroDrawing: Drawing = {
  cols: 15,
  rows: 6,
  routes: [
    { points: rect(0, 0, 6, 2), window: [0, 0.4] },
    { points: [[6, 1], [12, 1], [12, 4]], window: [0.35, 0.6] },
    { points: rect(9, 4, 15, 6), window: [0.55, 1] },
  ],
};

// Like the /portfolio header, most of it drafts on load: the first box, the connector, and about half the
// second box. The rest finishes as the page starts to scroll.
export const SERVICES_INTRO_LOAD_STEP = 0.75;

/** The second box's bottom edge, in the drawing's cells, where the margin chain starts. */
export const SERVICES_INTRO_ANCHOR = { row: 6, left: 9, right: 15 } as const;
