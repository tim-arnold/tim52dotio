import {
  PULSE_SEED,
  PULSE_SPACING,
  SERVICES_PULSE_SEED,
  generatePulses,
  pulseFrame,
  type Pulse,
} from '@/components/draft/pulses';

// Measured at 1440x900: 50 whole cells across, 32 down; the card grid spans x 160 to 1280, which is cells
// 5 (floor) to 46 (ceil); the card grid's scroll range is 403 to 2749.
const layout = { cols: 50, rows: 32, rangeStart: 403, rangeEnd: 2749, content: [5, 46] as const };
const SEEDS = [1, 7, 52, 999];
const SHARE_SEEDS = [52, 1, 7, 999, 3, 11, 20, 42, 77, 123];

const segments = ({ points }: Pulse) =>
  points.slice(1).map((b, i) => {
    const a = points[i];
    return { vertical: a[0] === b[0], length: Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), col: a[0] };
  });
const inMargin = (col: number) => col <= layout.content[0] || col >= layout.content[1];

describe('grid pulses', () => {
  it('is deterministic for a seed and layout, and changes with the seed', () => {
    expect(generatePulses(7, layout)).toEqual(generatePulses(7, layout));
    expect(generatePulses(8, layout)).not.toEqual(generatePulses(7, layout));
  });

  it('makes about one pulse per 207px of scroll range (180px slowed by 15%)', () => {
    expect(PULSE_SPACING).toBe(207);
    expect(generatePulses(7, layout)).toHaveLength(Math.round(2346 / PULSE_SPACING));
    expect(generatePulses(7, { ...layout, rangeEnd: 503 })).toHaveLength(1);
    expect(generatePulses(7, { ...layout, rangeEnd: 403 })).toHaveLength(0);
  });

  it.each(SEEDS)('seed %i: orthogonal polylines that start up or down, on integer cells inside the viewport', (seed) => {
    for (const pulse of generatePulses(seed, layout)) {
      const { points } = pulse;
      expect(points.length).toBeGreaterThanOrEqual(3);
      expect(points[0][0]).toBe(points[1][0]); // starts with a vertical run
      for (const s of segments(pulse)) expect(s.length).toBeGreaterThan(0);
      for (let i = 1; i < points.length; i++) {
        const [ac, ar] = points[i - 1];
        const [bc, br] = points[i];
        expect(ac === bc || ar === br).toBe(true);
      }
      for (const [c, r] of points) {
        expect(Number.isInteger(c) && Number.isInteger(r)).toBe(true);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(layout.cols);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(layout.rows);
      }
      expect(inMargin(points[0][0])).toBe(true);
    }
  });

  it('runs about half its length up or down inside the side margins (45 to 65% on average, 40 to 70% per seed)', () => {
    const shares = SHARE_SEEDS.map((seed) => {
      const all = generatePulses(seed, layout).flatMap(segments);
      const total = all.reduce((sum, s) => sum + s.length, 0);
      const vertical = all.filter((s) => s.vertical && inMargin(s.col)).reduce((sum, s) => sum + s.length, 0);
      return vertical / total;
    });
    const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
    expect(mean).toBeGreaterThanOrEqual(0.45);
    expect(mean).toBeLessThanOrEqual(0.65);
    for (const share of shares) {
      expect(share).toBeGreaterThanOrEqual(0.4);
      expect(share).toBeLessThanOrEqual(0.7);
    }
  });

  it.each([52, 7])('seed %i: each margin sends first runs across both inward and back toward the page edge', (seed) => {
    const firstAcross = generatePulses(seed, layout).map(({ points }) => {
      const left = points[0][0] <= layout.content[0];
      const dx = points[2][0] - points[1][0];
      return { left, inward: left ? dx > 0 : dx < 0 };
    });
    for (const side of [true, false]) {
      const runs = firstAcross.filter((r) => r.left === side);
      expect(runs.some((r) => r.inward)).toBe(true);
      expect(runs.some((r) => !r.inward)).toBe(true);
    }
  });

  it.each(SEEDS)('seed %i: across runs of 3 to 7 cells, at most 4 segments, alternating direction', (seed) => {
    for (const pulse of generatePulses(seed, layout)) {
      const segs = segments(pulse);
      expect(segs.length).toBeGreaterThanOrEqual(2);
      expect(segs.length).toBeLessThanOrEqual(4);
      segs.forEach((s, i) => expect(s.vertical).toBe(i % 2 === 0));
      for (const s of segs.filter((x) => !x.vertical)) {
        expect(s.length).toBeGreaterThanOrEqual(3);
        expect(s.length).toBeLessThanOrEqual(7);
      }
    }
  });

  it('sends some pulses in behind the cards', () => {
    const behind = SEEDS.flatMap((seed) => generatePulses(seed, layout)).filter(({ points }) =>
      points.some(([c]) => c > layout.content[0] && c < layout.content[1]),
    );
    expect(behind.length).toBeGreaterThan(0);
  });

  it('uses both side margins', () => {
    const starts = generatePulses(7, layout).map((p) => p.points[0][0]);
    expect(starts.some((c) => c <= layout.content[0])).toBe(true);
    expect(starts.some((c) => c >= layout.content[1])).toBe(true);
  });

  it('keeps every point at least one cell in from the viewport edges, so markers are never cut off', () => {
    const narrow = { ...layout, content: [1, 49] as const };
    for (const l of [layout, narrow]) {
      for (const seed of SHARE_SEEDS) {
        for (const { points } of generatePulses(seed, l)) {
          for (const [c] of points) {
            expect(c).toBeGreaterThanOrEqual(1);
            expect(c).toBeLessThanOrEqual(l.cols - 1);
          }
        }
      }
    }
  });

  it('still works with very narrow margins', () => {
    const narrow = { ...layout, content: [1, 49] as const };
    const pulses = generatePulses(7, narrow);
    expect(pulses.length).toBeGreaterThan(0);
    for (const pulse of pulses) {
      expect(pulse.points.length).toBeGreaterThanOrEqual(3);
      for (const s of segments(pulse)) expect(s.length).toBeGreaterThan(0);
      for (const [c] of pulse.points) expect(c >= 0 && c <= narrow.cols).toBe(true);
    }
  });

  it('gives windows inside the range, staggered, with 3 to 4 visible at once through the middle', () => {
    const pulses = generatePulses(7, layout);
    const starts = pulses.map((p) => p.window[0]);
    for (const { window: [start, end] } of pulses) {
      expect(start).toBeGreaterThanOrEqual(layout.rangeStart);
      expect(end).toBeLessThanOrEqual(layout.rangeEnd);
      expect(end).toBeGreaterThan(start);
    }
    for (let i = 1; i < starts.length; i++) expect(starts[i]).toBeGreaterThan(starts[i - 1]);
    let max = 0;
    for (let y = 0; y <= 3000; y += 5) {
      const visible = pulses.filter((p) => pulseFrame(p, y).opacity > 0).length;
      expect(visible).toBeLessThanOrEqual(4);
      max = Math.max(max, visible);
    }
    expect(max).toBeGreaterThanOrEqual(3);
  });

  it('drafts with the marker leading, then fades out, and is gone after its window; scrolling back rewinds', () => {
    const pulse = { points: [[0, 0], [10, 0], [10, 5]] as const, window: [1000, 1300] as const };
    expect(pulseFrame(pulse, 999)).toMatchObject({ opacity: 0 });
    const drafting = pulseFrame(pulse, 1080);
    expect(drafting.opacity).toBe(1);
    expect(drafting.route.dashOffset).toBeGreaterThan(0);
    expect(drafting.route.visible).toBe(true);
    const drawn = pulseFrame(pulse, 1170);
    expect(drawn.route.dashOffset).toBe(0);
    expect(drawn.opacity).toBe(1);
    const fading = pulseFrame(pulse, 1240);
    expect(fading.opacity).toBeGreaterThan(0);
    expect(fading.opacity).toBeLessThan(1);
    expect(pulseFrame(pulse, 1300).opacity).toBe(0);
    expect(pulseFrame(pulse, 5000).opacity).toBe(0);
    expect(pulseFrame(pulse, 1080)).toEqual(drafting);
  });

  describe('without crossings (/services, where rows have no card background)', () => {
    const noCross = { crossings: false };

    it('uses a different seed from /portfolio', () => {
      expect(SERVICES_PULSE_SEED).not.toBe(PULSE_SEED);
    });

    it('keeps the default (crossing) behavior unchanged when the option is omitted or true', () => {
      expect(generatePulses(52, layout, { crossings: true })).toEqual(generatePulses(52, layout));
    });

    it.each(SHARE_SEEDS)('seed %i: never goes inside the content columns and stays a cell in from them', (seed) => {
      const pulses = generatePulses(seed, layout, noCross);
      expect(pulses).toHaveLength(generatePulses(seed, layout).length);
      for (const pulse of pulses) {
        expect(pulse.points.length).toBeGreaterThanOrEqual(2);
        for (const s of segments(pulse)) expect(s.length).toBeGreaterThan(0);
        for (const [c, r] of pulse.points) {
          expect(Number.isInteger(c) && Number.isInteger(r)).toBe(true);
          expect(c < layout.content[0] || c > layout.content[1]).toBe(true);
          expect(c <= layout.content[0] - 1 || c >= layout.content[1] + 1).toBe(true);
          expect(c).toBeGreaterThanOrEqual(1);
          expect(c).toBeLessThanOrEqual(layout.cols - 1);
        }
      }
    });

    it('uses both margins and still runs mostly up and down', () => {
      const pulses = generatePulses(SERVICES_PULSE_SEED, layout, noCross);
      const starts = pulses.map((p) => p.points[0][0]);
      expect(starts.some((c) => c < layout.content[0])).toBe(true);
      expect(starts.some((c) => c > layout.content[1])).toBe(true);
      expect(pulses.some((p) => segments(p).some((s) => !s.vertical))).toBe(true);
    });

    it('makes no pulses rather than crossing when the margins are too narrow', () => {
      expect(generatePulses(7, { ...layout, content: [1, 49] }, noCross)).toEqual([]);
    });
  });
});
