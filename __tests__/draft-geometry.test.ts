import {
  GRID_CELL,
  line,
  pathData,
  pathLength,
  pointAt,
  rect,
  routeFrame,
  timeline,
  toPixels,
  windowProgress,
} from '@/components/draft/geometry';

describe('draft geometry', () => {
  it('uses a 28px grid cell', () => {
    expect(GRID_CELL).toBe(28);
  });

  it('rect returns a closed loop starting at the top-left corner', () => {
    expect(rect(0, 0, 2, 1)).toEqual([[0, 0], [2, 0], [2, 1], [0, 1], [0, 0]]);
  });

  it('line returns its two endpoints', () => {
    expect(line(1, 2, 5, 2)).toEqual([[1, 2], [5, 2]]);
  });

  it('converts grid points to pixels', () => {
    expect(toPixels([[1, 2]], 10)).toEqual([[10, 20]]);
  });

  it('measures path length across segments', () => {
    expect(pathLength(toPixels(rect(0, 0, 2, 1)))).toBe(6 * 28);
  });

  it('finds the point at a distance along the path', () => {
    const px = toPixels(rect(0, 0, 2, 1));
    expect(pointAt(px, 0)).toEqual([0, 0]);
    expect(pointAt(px, 70)).toEqual([56, 14]);
    expect(pointAt(px, 9999)).toEqual([0, 0]);
    expect(pointAt(px, -5)).toEqual([0, 0]);
    expect(pointAt(toPixels(line(0, 0, 3, 0)), 9999)).toEqual([84, 0]);
  });

  it('builds SVG path data', () => {
    expect(pathData(toPixels(line(0, 0, 1, 1)))).toBe('M0 0 L28 28');
  });

  it('maps timeline position into a route window', () => {
    expect(windowProgress([0.2, 0.6], 0.1)).toBe(0);
    expect(windowProgress([0.2, 0.6], 0.4)).toBeCloseTo(0.5);
    expect(windowProgress([0.2, 0.6], 0.9)).toBe(1);
    expect(() => windowProgress([0.5, 0.5], 0.5)).toThrow('Invalid window');
  });

  it('combines load and scroll progress', () => {
    expect(timeline(1, 0, 0.22)).toBeCloseTo(0.22);
    expect(timeline(1, 1, 0.22)).toBeCloseTo(1);
    expect(timeline(0, 0.5, 0)).toBeCloseTo(0.5);
    expect(timeline(2, -1, 0.22)).toBeCloseTo(0.22);
  });

  it('describes a route frame before, during, and after its window', () => {
    const route = { points: line(0, 0, 4, 0), window: [0.5, 1] as const };
    const before = routeFrame(route, 0.25);
    expect(before).toEqual({ length: 112, dashOffset: 112, marker: [0, 0], visible: false });

    const middle = routeFrame(route, 0.75);
    expect(middle.dashOffset).toBeCloseTo(56);
    expect(middle.marker).toEqual([56, 0]);
    expect(middle.visible).toBe(true);

    expect(routeFrame(route, 1)).toEqual({ length: 112, dashOffset: 0, marker: [112, 0], visible: true });
  });
});
