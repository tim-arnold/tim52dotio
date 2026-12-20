import type { Drawing } from '@/components/draft/geometry';
import {
  ABSTRACT_LOAD_STEP,
  ABSTRACT_SEED,
  HERO_LOAD_STEP,
  abstractDrawing,
  chatDrawing,
  contactDrawing,
  heroDrawing,
  servicesDrawing,
  servicesIntroDrawing,
  workDrawing,
} from '@/components/draft/drawings';

const all: Record<string, Drawing> = {
  hero: heroDrawing,
  services: servicesDrawing,
  work: workDrawing,
  chat: chatDrawing,
  contact: contactDrawing,
  abstract: abstractDrawing(),
  servicesIntro: servicesIntroDrawing,
};

describe.each(Object.entries(all))('%s drawing', (_name, drawing) => {
  it('keeps every point inside its bounds', () => {
    for (const route of drawing.routes) {
      for (const [c, r] of route.points) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(drawing.cols);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(drawing.rows);
      }
    }
  });

  it('uses valid windows inside 0 to 1', () => {
    for (const { window: [start, end] } of drawing.routes) {
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeLessThanOrEqual(1);
      expect(end).toBeGreaterThan(start);
    }
  });

  it('finishes exactly at the end of the timeline', () => {
    expect(Math.max(...drawing.routes.map((r) => r.window[1]))).toBe(1);
  });
});

describe('hero drawing', () => {
  it('drafts the browser frame during the load step', () => {
    expect(HERO_LOAD_STEP).toBe(0.22);
    expect(heroDrawing.routes[0].window).toEqual([0, 0.22]);
  });

  it('matches the approved route windows', () => {
    expect(heroDrawing.routes.map((r) => r.window)).toEqual([
      [0, 0.22],
      [0.22, 0.34],
      [0.26, 0.36],
      [0.32, 0.52],
      [0.48, 0.6],
      [0.56, 0.68],
      [0.64, 0.82],
      [0.72, 0.9],
      [0.8, 1],
    ]);
  });
});

describe('abstract drawing generator', () => {
  it('is deterministic for a seed and changes with the seed', () => {
    expect(abstractDrawing(ABSTRACT_SEED)).toEqual(abstractDrawing(ABSTRACT_SEED));
    expect(abstractDrawing()).toEqual(abstractDrawing(ABSTRACT_SEED));
    expect(abstractDrawing(ABSTRACT_SEED + 1)).not.toEqual(abstractDrawing(ABSTRACT_SEED));
  });

  it.each([ABSTRACT_SEED, 1, 7, 99, 12345])('seed %i: a handful of integer, grid-aligned routes in bounds', (seed) => {
    const drawing = abstractDrawing(seed);
    expect(drawing.cols).toBe(18);
    expect(drawing.rows).toBe(8);
    expect(drawing.routes.length).toBeGreaterThanOrEqual(6);
    expect(drawing.routes.length).toBeLessThanOrEqual(9);
    for (const { points } of drawing.routes) {
      expect(points.length).toBeGreaterThanOrEqual(2);
      for (const [c, r] of points) {
        expect(Number.isInteger(c) && Number.isInteger(r)).toBe(true);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(drawing.cols);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(drawing.rows);
      }
      // Orthogonal, non-zero segments only.
      for (let i = 1; i < points.length; i++) {
        const [ac, ar] = points[i - 1];
        const [bc, br] = points[i];
        expect(ac === bc || ar === br).toBe(true);
        expect(ac !== bc || ar !== br).toBe(true);
      }
    }
  });

  it.each([ABSTRACT_SEED, 1, 7, 99, 12345])('seed %i: staggers routes from 0 to 1, most of them inside the load step', (seed) => {
    const { routes } = abstractDrawing(seed);
    expect(routes[0].window[0]).toBe(0);
    for (let i = 1; i < routes.length; i++) {
      const [start, end] = routes[i].window;
      expect(end).toBeGreaterThan(start);
      expect(end).toBeLessThanOrEqual(1);
      expect(start).toBeGreaterThan(routes[i - 1].window[0]);
    }
    expect(routes[routes.length - 1].window[1]).toBe(1);
    // Mostly drafts on load: the load step covers most of the routes' starts.
    expect(routes.filter((r) => r.window[0] < ABSTRACT_LOAD_STEP).length).toBeGreaterThan(routes.length / 2);
  });
});
