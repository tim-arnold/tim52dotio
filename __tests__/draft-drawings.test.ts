import type { Drawing } from '@/components/draft/geometry';
import {
  HERO_LOAD_STEP,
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
