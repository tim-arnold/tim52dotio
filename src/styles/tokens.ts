// Mirrors the color custom properties in src/styles/globals/globals.scss.
// __tests__/contrast.test.ts checks these pairings against WCAG AA.
export const color = {
  bg: '#1d1a19',
  fg: '#ffffff',
  accent: '#2fd58a',
  onAccent: '#1d1a19',
} as const;

export const textAlpha = {
  muted: 0.78,
  faint: 0.5,
} as const;
