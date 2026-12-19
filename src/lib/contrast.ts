export type RGB = readonly [number, number, number];

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Composites `fg` at `alpha` opacity over an opaque `bg`. */
export function blend(fg: RGB, alpha: number, bg: RGB): RGB {
  const mix = (i: number) => Math.round(alpha * fg[i] + (1 - alpha) * bg[i]);
  return [mix(0), mix(1), mix(2)];
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance([r, g, b]: RGB): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
