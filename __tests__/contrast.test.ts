import { blend, contrastRatio, hexToRgb } from '@/lib/contrast';
import { color, textAlpha } from '@/styles/tokens';

const bg = hexToRgb(color.bg);
const fg = hexToRgb(color.fg);

describe('design token contrast (WCAG 2.2 AA)', () => {
  it('primary text on background is 17.30:1', () => {
    expect(contrastRatio(fg, bg)).toBeCloseTo(17.3, 1);
  });

  it('muted text on background is 10.87:1', () => {
    expect(contrastRatio(blend(fg, textAlpha.muted, bg), bg)).toBeCloseTo(10.87, 1);
  });

  it('faint text on background is 5.22:1 and clears AA', () => {
    const ratio = contrastRatio(blend(fg, textAlpha.faint, bg), bg);
    expect(ratio).toBeCloseTo(5.22, 1);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('accent on background is 9.07:1', () => {
    expect(contrastRatio(hexToRgb(color.accent), bg)).toBeCloseTo(9.07, 1);
  });

  it('button text on accent is 9.07:1', () => {
    expect(contrastRatio(hexToRgb(color.onAccent), hexToRgb(color.accent))).toBeCloseTo(9.07, 1);
  });

  it('error text (#ff9a9a) on background is about 8.5:1 and clears AA', () => {
    const ratio = contrastRatio(hexToRgb('#ff9a9a'), bg);
    expect(ratio).toBeCloseTo(8.5, 1);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('rejects malformed hex', () => {
    expect(() => hexToRgb('#12')).toThrow('Invalid hex color');
  });

  it('form field border (rgba(255,255,255,.4)) on background clears 3:1', () => {
    const ratio = contrastRatio(blend(fg, 0.4, bg), bg);
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
