import { servicesIntroDrawing } from '@/components/draft/drawings';
import {
  INTRO_RETRACT_LEAD,
  introProgress,
  introRetract,
  retractFrame,
  shouldClearBox2,
} from '@/components/draft/introRetract';

// Measured at 1440x900: the header drawing's stage runs y 112 to 280; the first row's text starts at
// document y 707 (rows top 671 plus the row's 36px top padding).
const timing = { stageTop: 112, stageBottom: 280, textTop: 707 };
const [box1, connector, box2] = servicesIntroDrawing.routes;

describe('services diagram: header retraction', () => {
  it('retracts as the first row text crosses the last few cells above the drawing, finishing before it arrives', () => {
    // Text top on screen = 707 - scrollY. Retraction starts when it is INTRO_RETRACT_LEAD below the stage bottom.
    const start = 707 - (280 + INTRO_RETRACT_LEAD);
    const end = 707 - 280;
    expect(introRetract(start, timing)).toBe(0);
    expect(introRetract((start + end) / 2, timing)).toBeCloseTo(0.5);
    expect(introRetract(end, timing)).toBe(1);
    expect(introRetract(end + 500, timing)).toBe(1);
  });

  it('finishes drafting the header, then holds, before retraction starts', () => {
    const retractStart = 707 - (280 + INTRO_RETRACT_LEAD);
    expect(introProgress(0, timing)).toBe(0);
    expect(introProgress(retractStart - 112, timing)).toBe(1);
    expect(introProgress(retractStart - 113, timing)).toBeLessThan(1);
    expect(introProgress(retractStart - 50, timing)).toBe(1);
  });

  it('box 1 is fully drawn before the un-draw, fully gone after it, and back on rewind', () => {
    const windows = { box1: [0, 0.55], connector: [0.45, 1] } as const;
    const before = retractFrame(box1, 1, 0, windows.box1, 'end');
    expect(before.visible).toBe(true);
    expect(before.drawn).toBeCloseTo(before.length);
    const mid = retractFrame(box1, 1, 0.3, windows.box1, 'end');
    expect(mid.drawn).toBeGreaterThan(0);
    expect(mid.drawn).toBeLessThan(mid.length);
    const after = retractFrame(box1, 1, 1, windows.box1, 'end');
    expect(after.drawn).toBe(0);
    expect(after.visible).toBe(false);
    // Rewind: a pure function of the retract value.
    expect(retractFrame(box1, 1, 0, windows.box1, 'end')).toEqual(before);
  });

  it('retracts box 1 from its end (the marker leading back), and the connector from its start toward box 2', () => {
    // Box 1 halfway retracted: drawn from 0 to half its length, marker at the drawn end.
    const box = retractFrame(box1, 1, 0.275, [0, 0.55], 'end');
    expect(box.dashArray).toBe(`${box.length}`);
    expect(box.dashOffset).toBeCloseTo(box.length / 2);
    // The connector halfway retracted from its start: only the half next to box 2 remains, and the marker
    // sits at the erasing front.
    const line = retractFrame(connector, 1, 0.725, [0.45, 1], 'start');
    const half = line.length / 2;
    const [gap0, gap, dash, tail] = line.dashArray.split(' ').map(Number);
    expect(gap0).toBe(0);
    expect(gap).toBeCloseTo(half);
    expect(dash).toBeCloseTo(half);
    expect(tail).toBe(line.length);
    expect(line.dashOffset).toBe(0);
    expect(line.drawn).toBeCloseTo(half);
    // The connector is 9 cells long (6 across, 3 down): halfway is 126px along the across leg from (168, 28).
    expect(line.marker[0]).toBeCloseTo(294);
    expect(line.marker[1]).toBe(28);
  });

  it('a route not yet drafted stays hidden regardless of retraction', () => {
    const frame = retractFrame(box2, 0.5, 0, [0.6, 1], 'end');
    expect(frame.visible).toBe(false);
    expect(frame.drawn).toBe(0);
  });

  it('clears box 2 only where it would sit over row text', () => {
    // Box 2 left edge vs the rightmost row text, with a cell of clearance.
    expect(shouldClearBox2(1232, 1256)).toBe(true);
    expect(shouldClearBox2(1681, 1520)).toBe(false);
    expect(shouldClearBox2(1270, 1250)).toBe(true); // less than a cell of clearance
    expect(shouldClearBox2(1280, 1250)).toBe(false);
  });
});
