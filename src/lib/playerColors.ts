/**
 * The eight plastic colours from the TI4 box, each with matching pixel-art
 * flagship and war sun sprites in /public/sprites.
 */
export type FleetColorId = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'black' | 'orange' | 'pink';

export interface FleetColor {
  id: FleetColorId;
  label: string;
  hex: string;
}

export const FLEET_COLORS: FleetColor[] = [
  { id: 'red', label: 'Red', hex: '#ef4444' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'green', label: 'Green', hex: '#22c55e' },
  { id: 'yellow', label: 'Yellow', hex: '#facc15' },
  { id: 'purple', label: 'Purple', hex: '#a855f7' },
  { id: 'black', label: 'Black', hex: '#94a3b8' },
  { id: 'orange', label: 'Orange', hex: '#f97316' },
  { id: 'pink', label: 'Pink', hex: '#ec4899' },
];

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Closest box colour for any hex (older saved games used free-form colours). */
export function nearestFleetColor(hex: string | undefined | null): FleetColor {
  const rgb = hex ? hexToRgb(hex) : null;
  if (!rgb) return FLEET_COLORS[1];
  let best = FLEET_COLORS[0];
  let bestDist = Infinity;
  for (const c of FLEET_COLORS) {
    const [r, g, b] = hexToRgb(c.hex)!;
    // Weighted distance that tracks perceived hue better than plain RGB.
    const d = 2 * (r - rgb[0]) ** 2 + 4 * (g - rgb[1]) ** 2 + 3 * (b - rgb[2]) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

export function flagshipSprite(hex: string | undefined | null): string {
  return `/sprites/flagship-${nearestFleetColor(hex).id}.webp`;
}

export function warSunSprite(hex: string | undefined | null): string {
  return `/sprites/warsun-${nearestFleetColor(hex).id}.webp`;
}
