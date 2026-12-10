// WCAG contrast helpers used to derive readable colours from a white-label primary.

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: number[]): string {
  return '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function mixHex(from: string, to: string, amount: number): string {
  const f = channels(from);
  const t = channels(to);
  return toHex(f.map((c, i) => c + (t[i] - c) * amount));
}

/** Best of white or near-black text on `bg`. */
export function readableOn(bg: string, dark = '#0b1220'): string {
  return contrastRatio('#ffffff', bg) >= contrastRatio(dark, bg) ? '#ffffff' : dark;
}

/** Moves `fg` toward black or white (whichever helps) until it reaches `min` against `bg`. */
export function ensureContrast(fg: string, bg: string, min = 4.5): string {
  if (contrastRatio(fg, bg) >= min) return fg;
  const target = luminance(bg) > 0.5 ? '#000000' : '#ffffff';
  for (let a = 0.1; a <= 1.0001; a += 0.1) {
    const c = mixHex(fg, target, a);
    if (contrastRatio(c, bg) >= min) return c;
  }
  return target;
}
