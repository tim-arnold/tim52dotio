import { CHAIN_SEED, chainOpacity, chainState, planChain, rowWindows } from '@/components/draft/chain';

// Measured at 1440x900: 51 x 32 cells; the rightmost row text ends at x 1256, so with a cell of clearance
// the chain may use columns 46 and up; the header's second box spans cells 44 to 50 with its bottom on row 10.
const layout = { cols: 51, rows: 32, minCol: 46, anchor: { row: 10, left: 44, right: 50 }, count: 7 };
// Measured at 1920x1080: 68 x 38 cells; row text ends at x 1500 (column 55 with clearance); box 2 spans 61 to 67.
const wide = { cols: 68, rows: 38, minCol: 55, anchor: { row: 10, left: 61, right: 67 }, count: 7 };
const SEEDS = [CHAIN_SEED, 1, 7, 52, 999];

type Plan = NonNullable<ReturnType<typeof planChain>>;
const links = (plan: Plan) => plan.routes.filter((_, i) => i % 2 === 0);
const isOrthogonal = (points: readonly (readonly [number, number])[]) =>
  points.every((p, i) => i === 0 || p[0] === points[i - 1][0] || p[1] === points[i - 1][1]);

describe('service chain layout', () => {
  it('is deterministic for a seed', () => {
    expect(planChain(layout)).toEqual(planChain(layout));
    expect(planChain({ ...wide, seed: 1 })).not.toEqual(planChain({ ...wide, seed: 7 }));
  });

  it.each(SEEDS)('seed %i: boxes and links stay right of the row text and a cell in from the viewport edge', (seed) => {
    for (const l of [layout, wide]) {
      const plan = planChain({ ...l, seed })!;
      plan.routes.forEach((route) => {
        route.points.forEach(([c, r]) => {
          expect(Number.isInteger(c) && Number.isInteger(r)).toBe(true);
          expect(c).toBeLessThanOrEqual(l.cols - 1);
          expect(c).toBeGreaterThanOrEqual(l.minCol);
        });
        expect(isOrthogonal(route.points)).toBe(true);
      });
      expect(plan.bottom).toBeLessThanOrEqual(l.rows - 1);
    }
  });

  it('starts the first link on box 2 but clear of the row text, even where box 2 reaches over the text', () => {
    // Box 2 spanning cells 40 to 50 reaches well left of the text clearance (46).
    for (const l of [layout, wide, { ...layout, anchor: { row: 10, left: 40, right: 50 } }]) {
      const [first] = planChain(l)!.routes;
      expect(first.points[0][1]).toBe(l.anchor.row);
      expect(first.points[0][0]).toBeGreaterThanOrEqual(l.minCol);
      expect(first.points[0][0]).toBeGreaterThan(l.anchor.left);
      expect(first.points[0][0]).toBeLessThan(l.anchor.right);
    }
  });

  it('shows no chain rather than start the first link over the row text', () => {
    // Box 2 entirely left of the text clearance: no column on its bottom edge is clear of the text.
    expect(planChain({ ...layout, anchor: { row: 10, left: 38, right: 45 } })).toBeNull();
  });

  it('starts on the second header box and links each box to the last', () => {
    const plan = planChain(layout)!;
    const [first] = plan.routes;
    expect(first.points[0][1]).toBe(10);
    expect(first.points[0][0]).toBeGreaterThan(44);
    expect(first.points[0][0]).toBeLessThan(50);
    for (let i = 1; i < plan.boxes.length; i++) {
      const link = links(plan)[i].points;
      expect(link[0][1]).toBe(plan.boxes[i - 1].top + plan.boxes[i - 1].height);
      expect(link[link.length - 1][1]).toBe(plan.boxes[i].top);
    }
  });

  it('makes boxes 3 wide at 1440 and 4 wide where the margin allows, 2 tall when they fit', () => {
    const narrow = planChain(layout)!;
    expect(narrow.boxes.every((b) => b.width === 3 && b.height === 2)).toBe(true);
    expect(narrow.count).toBe(7);
    const roomy = planChain(wide)!;
    expect(roomy.boxes.every((b) => b.width === 4 && b.height === 2)).toBe(true);
  });

  it.each(SEEDS)('seed %i: staggers boxes by 1 or 2 cells, not in strict alternation', (seed) => {
    const plan = planChain({ ...wide, seed })!;
    const steps = plan.boxes.slice(1).map((b, i) => b.x0 - plan.boxes[i].x0);
    for (const step of steps) expect(Math.abs(step)).toBeLessThanOrEqual(2);
    expect(steps.some((s) => s !== 0)).toBe(true);
    // Not a strict left-right-left alternation of equal steps.
    const alternating = steps.every((s, i) => i === 0 || (s === -steps[i - 1] && s !== 0));
    expect(alternating).toBe(false);
  });

  it('jogs links between offset boxes (down, across, down) where there is room between them', () => {
    // 1920x1200: tall enough for 2-tall boxes with 2 rows between them.
    const plan = planChain({ ...wide, rows: 42 })!;
    expect(plan.boxes[0].height).toBe(2);
    expect(links(plan).slice(1).some((l) => l.points.length === 4)).toBe(true);
    // At 1440x900 there is only room for 1 row between 2-tall boxes, so links drop straight between
    // boxes staggered by a cell.
    const tight = planChain(layout)!;
    expect(links(tight).slice(1).every((l) => l.points.length === 2)).toBe(true);
  });

  it('falls back to straight links, then 1-tall boxes, then fewer boxes on short viewports', () => {
    const short = planChain({ ...layout, rows: 26 })!;
    expect(short.boxes[0].height).toBe(1);
    expect(short.count).toBe(7);
    expect(short.bottom).toBeLessThanOrEqual(25);
    const tiny = planChain({ ...layout, rows: 20 })!;
    expect(tiny.count).toBeLessThan(7);
    expect(tiny.bottom).toBeLessThanOrEqual(19);
  });

  it('lines the boxes up when the margin is exactly one box wide, and shows no chain when narrower', () => {
    const exact = planChain({ ...layout, minCol: 47 })!;
    expect(exact.boxes.every((b) => b.x0 === 47 && b.width === 3)).toBe(true);
    expect(planChain({ ...layout, minCol: 48 })).toBeNull();
    expect(planChain({ ...layout, count: 0 })).toBeNull();
  });
});

describe('service chain schedule', () => {
  // Seven rows about 230px apart in a 900px viewport.
  const tops = [671, 901, 1131, 1376, 1593, 1781, 2009];
  const windows = rowWindows(tops, 900);
  const visibleBoxes = (y: number) =>
    chainState(y, windows, 7).routes.filter((r, i) => i % 2 === 1 && r.draw > 0 && r.retract < 1).length;

  it('drafts rows one after another', () => {
    for (let i = 1; i < windows.length; i++) expect(windows[i][0]).toBeGreaterThanOrEqual(windows[i - 1][1]);
  });

  it('has at most 3 boxes on screen at any scroll position', () => {
    let max = 0;
    for (let y = 0; y <= 2600; y += 2) max = Math.max(max, visibleBoxes(y));
    expect(max).toBe(3);
  });

  it('draws, holds, and un-draws each box in order, and the last two hold', () => {
    for (let i = 0; i < 7; i++) {
      const box = (y: number) => chainState(y, windows, 7).routes[i * 2 + 1];
      const [drawStart, drawEnd] = windows[i];
      expect(box(drawStart).draw).toBe(0);
      expect(box(drawEnd)).toEqual({ draw: 1, retract: 0 });
      const later = windows[i + 2];
      if (later) {
        // Held until box i + 2 starts, gone partway through its window.
        expect(box(later[0])).toEqual({ draw: 1, retract: 0 });
        expect(box(later[0] + (later[1] - later[0]) * 0.61).retract).toBe(1);
      } else {
        expect(box(5000)).toEqual({ draw: 1, retract: 0 });
      }
    }
  });

  it('retracts each link after the box before it, toward the next box', () => {
    const state = (y: number) => chainState(y, windows, 7);
    const [s, e] = windows[3]; // box 1 and the link into box 2 un-draw here
    const mid = s + (e - s) * 0.62;
    expect(state(mid).routes[3].retract).toBe(1); // box 1 gone
    expect(state(mid).routes[4].retract).toBeGreaterThan(0); // link 2 retracting
    expect(state(mid).routes[4].retract).toBeLessThan(1);
  });

  it('un-draws header box 2 as box 1 drafts', () => {
    const [s, e] = windows[1];
    expect(chainState(s, windows, 7).root).toBe(0);
    expect(chainState(e, windows, 7).root).toBe(1);
  });

  it('rewinds on scroll up', () => {
    const y = windows[4][0] + 50;
    const forward = chainState(y, windows, 7);
    chainState(2600, windows, 7);
    expect(chainState(y, windows, 7)).toEqual(forward);
  });

  it('fades the whole chain as the contact section crosses its band', () => {
    expect(chainOpacity(900, 280, 868)).toBe(1);
    expect(chainOpacity(574, 280, 868)).toBeCloseTo(0.5);
    expect(chainOpacity(200, 280, 868)).toBe(0);
  });
});
