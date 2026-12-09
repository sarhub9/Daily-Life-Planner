function parse(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(hex: string, target: number, amt: number) {
  const [r, g, b] = parse(hex).map((c) => Math.round(c + (target - c) * amt));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export const darken = (hex: string, amt = 0.4) => mix(hex, 0, amt);
export const lighten = (hex: string, amt = 0.15) => mix(hex, 255, amt);

/** Dark gradient for signals, dots, rings: slightly bright top-left → deep bottom-right. */
export const grad = (hex: string) =>
  `linear-gradient(135deg, ${lighten(hex, 0.1)} 0%, ${hex} 40%, ${darken(hex, 0.42)} 100%)`;

/** Distinct, readable icon colours used instead of icon background chips. */
export const iconPalette = ["var(--ink-2)"];
export const pickIconColor = (i: number) => iconPalette[i % iconPalette.length];
