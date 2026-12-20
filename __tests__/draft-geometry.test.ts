import {
  bandProgress,
  GRID_CELL,
  line,
  pathData,
  pathLength,
  pointAt,
  rect,
  routeFrame,
  approach,
  HERO_HOLD,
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
    expect(stageFrame({ ...hero, ownTop: 72, nextTop: 1020 })).toEqual({ scroll: 0, opacity: 1, fading: false });
    // Fade starts at 644 - 948 = -304. The hero holds for 4 cells (112px), so drafting ends at -192.
    expect(stageFrame({ ...hero, ownTop: -191, nextTop: 757 }).scroll).toBeLessThan(1);
    expect(stageFrame({ ...hero, ownTop: -192, nextTop: 756 })).toEqual({ scroll: 1, opacity: 1, fading: false });
    expect(stageFrame({ ...hero, ownTop: -304, nextTop: 644 })).toEqual({ scroll: 1, opacity: 1, fading: false });
    const mid = stageFrame({ ...hero, ownTop: -486, nextTop: 462 });
    expect(mid.opacity).toBeCloseTo(0.5);
    expect(stageFrame({ ...hero, ownTop: -700, nextTop: 248 }).opacity).toBe(0);
  });

  it('hero: finishes drafting the moment its fade begins when the next block starts inside the stage', () => {
    // A short header: the next block reaches the stage bottom (644) when ownTop = 644 - 600 = 44, before the
    // usual drafting window (from ownTop 0) even starts.
    const header = { ...stage, heroHeight: 340 };
    const at = (ownTop: number) => stageFrame({ ...header, ownTop, nextTop: ownTop + 600 });
    expect(at(72)).toEqual({ scroll: 0, opacity: 1, fading: false });
    expect(at(45).scroll).toBe(0);
    expect(at(44)).toEqual({ scroll: 1, opacity: 1, fading: false });
    expect(at(43).fading).toBe(true);
  });

  it('hero: drafts by half gone when the next block is far away', () => {
    const hero = { ...stage, heroHeight: 820 };
    expect(stageFrame({ ...hero, ownTop: -205, nextTop: 2000 }).scroll).toBeCloseTo(0.5);
    expect(stageFrame({ ...hero, ownTop: -410, nextTop: 2000 }).scroll).toBe(1);
  });

  it('section: fades in and starts drafting as its top crosses the stage', () => {
    const before = stageFrame({ ...stage, ownTop: 700, nextTop: null });
    expect(before).toEqual({ scroll: 0, opacity: 0, fading: false });
    const mid = stageFrame({ ...stage, ownTop: 462, nextTop: null });
    expect(mid.opacity).toBeCloseTo(0.5);
    expect(mid.scroll).toBeGreaterThan(0);
    expect(mid.scroll).toBeLessThan(1);
  });

  it('section: finishes drafting at stageTop minus the stage height, or the header, whichever comes first', () => {
    // stageTop - band = 280 - 364 = -84; header (72) is reached first.
    expect(stageFrame({ ...stage, ownTop: 72, nextTop: null })).toEqual({ scroll: 1, opacity: 1, fading: false });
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
  it('hero at 1440x900: drafts until 112px of scroll before it fades, so the interior gets more distance', () => {
    const hero = { stageTop: 196, stageBottom: 560, headerBottom: 67, viewportHeight: 900, heroHeight: 820 };
    const at = (ownTop: number) => stageFrame({ ...hero, ownTop, nextTop: ownTop + 948 });
    expect(HERO_HOLD).toBe(112);
    // Drafting runs from ownTop 0 to -276 (276px of scroll), then holds 112px until the fade at -388.
    expect(at(-138).scroll).toBeCloseTo(0.5);
    expect(at(-275).scroll).toBeLessThan(1);
    expect(at(-276)).toEqual({ scroll: 1, opacity: 1, fading: false });
    expect(at(-388)).toEqual({ scroll: 1, opacity: 1, fading: false });
    const fading = at(-389);
    expect(fading.opacity).toBeLessThan(1);
    expect(fading.fading).toBe(true);
  });

  // Measured at 1440x900: the 308px work drawing on a 196..504 stage, project cards 484px below the
  // section top, so the fade starts at ownTop 504 - 484 = 20.
  it('work at 1440x900: finishes drafting 180px of scroll before it fades, without delaying the fade', () => {
    const work = { stageTop: 196, stageBottom: 504, headerBottom: 67, viewportHeight: 900 };
    const at = (ownTop: number) => stageFrame({ ...work, ownTop, nextTop: ownTop + 484 });
    expect(at(201).scroll).toBeLessThan(1);
    expect(at(200).scroll).toBe(1);
    // Fully faded in once the section top reaches the stage top, then holds until the fade at 20.
    expect(at(196)).toEqual({ scroll: 1, opacity: 1, fading: false });
    expect(at(20)).toEqual({ scroll: 1, opacity: 1, fading: false });
    expect(at(19).opacity).toBeLessThan(1);
  });

  // Measured at 1440x900: the 364px services drawing on a 196..560 stage. Its fade began at scroll 2024
  // with the services section at document top 1679 (ownTop -345), so the work content is 905px below it.
  it('fadeLead moves the whole fade window earlier, and drafting still holds before it', () => {
    const services = { stageTop: 196, stageBottom: 560, headerBottom: 67, viewportHeight: 900 };
    const at = (ownTop: number, fadeLead?: number) =>
      stageFrame({ ...services, ownTop, nextTop: ownTop + 905, fadeLead });
    // Without a lead, the fade runs while the work content top goes 560 -> 196: ownTop -345 -> -709.
    expect(at(-345).opacity).toBe(1);
    expect(at(-346).opacity).toBeLessThan(1);
    expect(at(-709).opacity).toBe(0);
    // A 168px lead shifts both ends by 168: ownTop -177 -> -541, still 364px long.
    expect(at(-177, 168)).toEqual({ scroll: 1, opacity: 1, fading: false });
    expect(at(-178, 168).fading).toBe(true);
    expect(at(-359, 168).opacity).toBeCloseTo(0.5);
    expect(at(-541, 168).opacity).toBe(0);
  });

  it('fadeLead pulls drafting earlier when the hold would otherwise overlap the fade', () => {
    const at = (ownTop: number, fadeLead?: number) => stageFrame({ ...stage, ownTop, nextTop: ownTop + 300, fadeLead });
    // Next block 300px below: the fade starts at ownTop 644 - 300 = 344, or 512 with a 168px lead.
    // No lead: the hold compresses to half of 644 - 344 = 300, so drafting ends at 344 + 150 = 494.
    expect(at(495).scroll).toBeLessThan(1);
    expect(at(494).scroll).toBe(1);
    // With the lead: half of 644 - 512 = 132, so drafting ends at 512 + 66 = 578, before the earlier fade.
    expect(at(579, 168).scroll).toBeLessThan(1);
    expect(at(578, 168).scroll).toBe(1);
    expect(at(512, 168).fading).toBe(false);
    expect(at(511, 168).fading).toBe(true);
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

describe('drafting smoothing', () => {
  it('eases toward the target with a 0.8s time constant', () => {
    // After one time constant, about 63% of the gap is closed.
    expect(approach(0, 1, 0.8)).toBeCloseTo(1 - Math.exp(-1), 2);
    expect(approach(0, 1, 0.016)).toBeGreaterThan(0);
    expect(approach(0, 1, 0.016)).toBeLessThan(0.05);
  });

  it('rewinds the same way', () => {
    const v = approach(1, 0, 0.4);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });

  it('converges exactly and never overshoots', () => {
    let v = 0;
    let frames = 0;
    while (v !== 1 && frames < 1000) {
      v = approach(v, 1, 1 / 60);
      expect(v).toBeLessThanOrEqual(1);
      frames++;
    }
    expect(v).toBe(1);
    // Settles within about 3 seconds at 60fps rather than crawling through an exponential tail.
    expect(frames).toBeLessThan(180);
  });

  it('treats a missing, non-finite, or negative dt as no time passed', () => {
    for (const dt of [NaN, Infinity, -Infinity, -0.5]) {
      expect(approach(0.2, 0.7, dt)).toBe(0.2);
    }
  });

  it('returns the target when already there or when no time has passed', () => {
    expect(approach(0.5, 0.5, 0.016)).toBe(0.5);
    expect(approach(0.2, 0.7, 0)).toBe(0.2);
  });
});
