import { PULSE_SPACING, generatePulses, pulseFrame } from '@/components/draft/pulses';

const layout = { cols: 51, rows: 32, rangeStart: 300, rangeEnd: 3900, content: [6, 45] as const };

describe('grid pulses', () => {
  it('is deterministic for a seed and layout, and changes with the seed', () => {
    expect(generatePulses(7, layout)).toEqual(generatePulses(7, layout));
    expect(generatePulses(8, layout)).not.toEqual(generatePulses(7, layout));
  });

  it('makes about one pulse per spacing of scroll range', () => {
    expect(PULSE_SPACING).toBeGreaterThanOrEqual(300);
    expect(PULSE_SPACING).toBeLessThanOrEqual(400);
    expect(generatePulses(7, layout)).toHaveLength(Math.round(3600 / PULSE_SPACING));
    expect(generatePulses(7, { ...layout, rangeEnd: 400 })).toHaveLength(1);
    expect(generatePulses(7, { ...layout, rangeEnd: 300 })).toHaveLength(0);
  });

  it.each([1, 7, 52, 999])('seed %i: single orthogonal polylines of 2 to 3 segments, across first, inside the viewport', (seed) => {
    for (const { points } of generatePulses(seed, layout)) {
      expect(points.length).toBeGreaterThanOrEqual(3);
      expect(points.length).toBeLessThanOrEqual(4);
      expect(points[0][1]).toBe(points[1][1]); // first segment runs across
      for (let i = 1; i < points.length; i++) {
        const [ac, ar] = points[i - 1];
        const [bc, br] = points[i];
        expect(ac === bc || ar === br).toBe(true);
        expect(ac !== bc || ar !== br).toBe(true);
        // Alternates across / up-down.
        expect(ar === br).toBe(i % 2 === 1);
      }
      for (const [c, r] of points) {
        expect(Number.isInteger(c) && Number.isInteger(r)).toBe(true);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(layout.cols);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(layout.rows);
      }
    }
  });

  it.each([1, 7, 52, 999])('seed %i: starts in a side margin and runs into the margin first', (seed) => {
    for (const { points } of generatePulses(seed, layout)) {
      const [c0] = points[0];
      const [c1] = points[1];
      const left = c0 <= layout.content[0];
      expect(left || c0 >= layout.content[1]).toBe(true);
      // The across-then-up/down turn stays in that margin, where it shows between the cards.
      expect(left ? c1 <= layout.content[0] : c1 >= layout.content[1]).toBe(true);
    }
  });

  it('falls back to anywhere on the grid when the margins are too narrow', () => {
    const narrow = { ...layout, content: [1, 50] as const };
    expect(generatePulses(7, narrow).length).toBeGreaterThan(0);
  });

  it('gives each pulse a window inside the range, and never shows more than two at once', () => {
    const pulses = generatePulses(7, layout);
    for (const { window: [start, end] } of pulses) {
      expect(start).toBeGreaterThanOrEqual(layout.rangeStart);
      expect(end).toBeLessThanOrEqual(layout.rangeEnd);
      expect(end).toBeGreaterThan(start);
    }
    for (let y = 0; y <= 4200; y += 5) {
      const visible = pulses.filter((p) => pulseFrame(p, y).opacity > 0);
      expect(visible.length).toBeLessThanOrEqual(2);
    }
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
    // Pure function of scroll: going back gives the same frame.
    expect(pulseFrame(pulse, 1080)).toEqual(drafting);
  });
});
