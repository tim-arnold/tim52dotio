import {
  bandProgress,
  GRID_CELL,
  line,
  pathData,
  pathLength,
  pointAt,
  rect,
  routeFrame,
  minHold,
  snap,
  stageFrame,
  stageTop,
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

describe('fixed stage math', () => {
  it('snaps to whole grid cells', () => {
    expect(snap(41)).toBe(28);
    expect(snap(43)).toBe(56);
    expect(snap(41, GRID_CELL, 'ceil')).toBe(56);
    expect(snap(55, GRID_CELL, 'floor')).toBe(28);
    expect(snap(25, 10)).toBe(30);
  });

  it('measures how far a moving edge has travelled through a band', () => {
    expect(bandProgress(700, 600, 300)).toBe(0);
    expect(bandProgress(450, 600, 300)).toBeCloseTo(0.5);
    expect(bandProgress(100, 600, 300)).toBe(1);
    // A zero-length band is a step at its position.
    expect(bandProgress(301, 300, 300)).toBe(0);
    expect(bandProgress(300, 300, 300)).toBe(1);
  });

  it('stages a drawing where its placeholder sits once its section reaches the header, on a grid line', () => {
    // Section padding of 128px above the placeholder: 72 + 128 = 200, snapped down the page to 224.
    expect(stageTop(900, 364, 72, 128)).toBe(224);
    // Pulled up to fit a short viewport, but never closer than one cell to the header.
    expect(stageTop(560, 364, 72, 128)).toBe(168);
    expect(stageTop(400, 364, 72, 128)).toBe(112);
    expect(stageTop(900, 364, 72, 0)).toBe(112);
  });

  const stage = { stageTop: 280, stageBottom: 644, headerBottom: 72, viewportHeight: 900 };

  it('hero: fully visible, drafts as the hero scrolls, and fades as the next content block crosses the stage', () => {
    const hero = { ...stage, heroHeight: 820 };
    // Next content block starts 948px below the hero top.
    expect(stageFrame({ ...hero, ownTop: 72, nextTop: 1020 })).toEqual({ scroll: 0, opacity: 1 });
    // Fade starts at 644 - 948 = -304. A full 180px hold would end drafting at -124, but that leaves the
    // drafting window less than half the 304px available, so the hold compresses to 152 (end -152).
    expect(stageFrame({ ...hero, ownTop: -151, nextTop: 797 }).scroll).toBeLessThan(1);
    expect(stageFrame({ ...hero, ownTop: -152, nextTop: 796 })).toEqual({ scroll: 1, opacity: 1 });
    expect(stageFrame({ ...hero, ownTop: -304, nextTop: 644 })).toEqual({ scroll: 1, opacity: 1 });
    const mid = stageFrame({ ...hero, ownTop: -486, nextTop: 462 });
    expect(mid.opacity).toBeCloseTo(0.5);
    expect(stageFrame({ ...hero, ownTop: -700, nextTop: 248 }).opacity).toBe(0);
  });

  it('hero: drafts by half gone when the next block is far away', () => {
    const hero = { ...stage, heroHeight: 820 };
    expect(stageFrame({ ...hero, ownTop: -205, nextTop: 2000 }).scroll).toBeCloseTo(0.5);
    expect(stageFrame({ ...hero, ownTop: -410, nextTop: 2000 }).scroll).toBe(1);
  });

  it('section: fades in and starts drafting as its top crosses the stage', () => {
    const before = stageFrame({ ...stage, ownTop: 700, nextTop: null });
    expect(before).toEqual({ scroll: 0, opacity: 0 });
    const mid = stageFrame({ ...stage, ownTop: 462, nextTop: null });
    expect(mid.opacity).toBeCloseTo(0.5);
    expect(mid.scroll).toBeGreaterThan(0);
    expect(mid.scroll).toBeLessThan(1);
  });

  it('section: finishes drafting at stageTop minus the stage height, or the header, whichever comes first', () => {
    // stageTop - band = 280 - 364 = -84; header (72) is reached first.
    expect(stageFrame({ ...stage, ownTop: 72, nextTop: null })).toEqual({ scroll: 1, opacity: 1 });
    const tall = { stageTop: 400, stageBottom: 500, headerBottom: 72, viewportHeight: 900 };
    expect(stageFrame({ ...tall, ownTop: 300, nextTop: null }).scroll).toBe(1);
    expect(stageFrame({ ...tall, ownTop: 301, nextTop: null }).scroll).toBeLessThan(1);
  });

  it('holds a full drawing for max(6 cells, 20% of the viewport) of scroll', () => {
    expect(minHold(900)).toBe(180);
    expect(minHold(600)).toBe(168);
  });

  // Measured at 1440x900: header 67, stage 196..560 for the 364px hero, hero 820 tall at top 67,
  // about content 948px below the hero top, so the fade starts at ownTop 560 - 948 = -388.
  it('hero at 1440x900: finishes drafting 180px of scroll before it fades', () => {
    const hero = { stageTop: 196, stageBottom: 560, headerBottom: 67, viewportHeight: 900, heroHeight: 820 };
    const at = (ownTop: number) => stageFrame({ ...hero, ownTop, nextTop: ownTop + 948 });
    expect(at(-207).scroll).toBeLessThan(1);
    expect(at(-208)).toEqual({ scroll: 1, opacity: 1 });
    expect(at(-388)).toEqual({ scroll: 1, opacity: 1 });
    expect(at(-389).opacity).toBeLessThan(1);
  });

  // Measured at 1440x900: the 308px work drawing on a 196..504 stage, project cards 484px below the
  // section top, so the fade starts at ownTop 504 - 484 = 20.
  it('work at 1440x900: finishes drafting 180px of scroll before it fades, without delaying the fade', () => {
    const work = { stageTop: 196, stageBottom: 504, headerBottom: 67, viewportHeight: 900 };
    const at = (ownTop: number) => stageFrame({ ...work, ownTop, nextTop: ownTop + 484 });
    expect(at(201).scroll).toBeLessThan(1);
    expect(at(200).scroll).toBe(1);
    // Fully faded in once the section top reaches the stage top, then holds until the fade at 20.
    expect(at(196)).toEqual({ scroll: 1, opacity: 1 });
    expect(at(20)).toEqual({ scroll: 1, opacity: 1 });
    expect(at(19).opacity).toBeLessThan(1);
  });

  it('compresses drafting and the hold when the next block is close, never delaying the fade', () => {
    // Next block 100px below the section top: fade starts at 544, 100px after drafting starts at 644.
    const at = (ownTop: number) => stageFrame({ ...stage, ownTop, nextTop: ownTop + 100 });
    expect(at(595).scroll).toBeLessThan(1);
    expect(at(594).scroll).toBe(1);
    // Fade-out runs on schedule: at ownTop 400 the next block (500) is 144px into the 364px stage.
    expect(at(400).opacity).toBeCloseTo(1 - 144 / 364);
  });

  it('section: crossfades out as the next content block crosses the stage', () => {
    expect(stageFrame({ ...stage, ownTop: -500, nextTop: 462 }).opacity).toBeCloseTo(0.5);
    expect(stageFrame({ ...stage, ownTop: -700, nextTop: 200 }).opacity).toBe(0);
    // The last drawing on a page holds.
    expect(stageFrame({ ...stage, ownTop: -700, nextTop: null }).opacity).toBe(1);
  });
});
