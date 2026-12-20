import { chainOpacity, chainTarget, planChain } from '@/components/draft/chain';

// Measured at 1440x900: 50 x 32 cells, service rows end at cell 46, and the header's second box sits at
// cells 43 to 49 with its bottom edge on row 10.
const layout = { cols: 50, rows: 32, contentRight: 46, anchor: { row: 10, left: 43, right: 49 }, count: 7 };

const boxes = (plan: NonNullable<ReturnType<typeof planChain>>) => plan.routes.filter((_, i) => i % 2 === 1);
const xs = (plan: NonNullable<ReturnType<typeof planChain>>) => plan.routes.flatMap((r) => r.points.map(([c]) => c));

describe('service chain', () => {
  it('puts one 2-wide box per row in the right margin, a cell clear of the content and the viewport edge', () => {
    const plan = planChain(layout)!;
    expect(plan.routes).toHaveLength(14); // a connector and a box per row
    for (const c of xs(plan)) {
      expect(c).toBeGreaterThanOrEqual(layout.contentRight + 1);
      expect(c).toBeLessThanOrEqual(layout.cols - 1);
    }
    for (const box of boxes(plan)) {
      const cols = box.points.map(([c]) => c);
      expect(Math.max(...cols) - Math.min(...cols)).toBe(2);
    }
  });

  it('starts at the second header box and links each box to the last with a vertical trace', () => {
    const plan = planChain(layout)!;
    // The chain column (48) is under the box, so the first trace drops straight from its bottom edge.
    expect(plan.routes[0].points[0]).toEqual([48, 10]);
    for (let i = 2; i < plan.routes.length; i += 2) {
      const [[ac, ar], [bc, br]] = plan.routes[i].points;
      expect(ac).toBe(bc);
      expect(br).toBeGreaterThan(ar);
    }
    // Every point is on an integer cell and the routes are orthogonal.
    for (const { points } of plan.routes) {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        expect(a[0] === b[0] || a[1] === b[1]).toBe(true);
      }
      for (const [c, r] of points) expect(Number.isInteger(c) && Number.isInteger(r)).toBe(true);
    }
  });

  it('fits 2-tall boxes in the viewport at 1440x900, ending on or above the last row', () => {
    const plan = planChain(layout)!;
    expect(plan.boxHeight).toBe(2);
    expect(plan.bottom).toBeLessThanOrEqual(layout.rows - 1);
    expect(plan.count).toBe(7);
  });

  it('elbows across to the chain column when the box is elsewhere (1920 wide)', () => {
    const wide = { cols: 68, rows: 38, contentRight: 56, anchor: { row: 10, left: 61, right: 67 }, count: 7 };
    const plan = planChain(wide)!;
    const [first] = plan.routes;
    expect(first.points[0][1]).toBe(10);
    expect(first.points.length).toBe(4); // down, across, down
    expect(first.points[first.points.length - 1][0]).toBeLessThan(61);
  });

  it('falls back to 1-tall boxes, then to fewer boxes, when the viewport is short', () => {
    const short = planChain({ ...layout, rows: 26 })!;
    expect(short.boxHeight).toBe(1);
    expect(short.count).toBe(7);
    expect(short.bottom).toBeLessThanOrEqual(25);
    const tiny = planChain({ ...layout, rows: 20 })!;
    expect(tiny.count).toBeLessThan(7);
    expect(tiny.bottom).toBeLessThanOrEqual(19);
  });

  it('renders nothing when the right margin is narrower than 4 cells, or there are no rows', () => {
    expect(planChain({ ...layout, contentRight: 47 })).toBeNull();
    expect(planChain({ ...layout, count: 0 })).toBeNull();
  });

  it('staggers windows across the chain timeline, each box after its connector, ending at 1', () => {
    const plan = planChain(layout)!;
    const ends = plan.routes.map((r) => r.window[1]);
    expect(Math.max(...ends)).toBe(1);
    for (let i = 1; i < plan.routes.length; i++) {
      expect(plan.routes[i].window[0]).toBeGreaterThan(plan.routes[i - 1].window[0]);
    }
  });

  it('maps scroll to the chain timeline one row at a time, and rewinds', () => {
    const windows = [
      [0, 100],
      [100, 200],
    ] as const;
    expect(chainTarget(-50, windows)).toBe(0);
    expect(chainTarget(50, windows)).toBeCloseTo(0.25);
    expect(chainTarget(150, windows)).toBeCloseTo(0.75);
    expect(chainTarget(500, windows)).toBe(1);
    expect(chainTarget(50, windows)).toBeCloseTo(0.25);
    expect(chainTarget(10, [])).toBe(0);
  });

  it('fades the whole chain as the contact section crosses its band', () => {
    expect(chainOpacity(900, 280, 868)).toBe(1);
    expect(chainOpacity(574, 280, 868)).toBeCloseTo(0.5);
    expect(chainOpacity(200, 280, 868)).toBe(0);
  });
});
