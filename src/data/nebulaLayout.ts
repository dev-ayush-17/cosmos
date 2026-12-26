/**
 * Single source of truth for desktop nebula star coordinates.
 * Normalized to the FULL #nebula section container (0..1, origin top-left)
 * so GLSL local ionization bubbles and clickable HTML stars align pixel-for-pixel.
 */
export interface StarCoord {
  /** Normalized horizontal position (0 = left, 1 = right) */
  x: number;
  /** Normalized vertical position (0 = top, 1 = bottom) */
  y: number;
  /** Optical apparent magnitude scale */
  size: number;
  /** Staggered subtle scintillation delay */
  delay: string;
}

export const DESKTOP_STAR_COORDS: StarCoord[] = [
  { x: 0.25, y: 0.45, size: 30, delay: '0s' },
  { x: 0.46, y: 0.34, size: 28, delay: '1.3s' },
  { x: 0.67, y: 0.44, size: 28, delay: '2.4s' },
  { x: 0.43, y: 0.69, size: 26, delay: '0.7s' },
  { x: 0.74, y: 0.68, size: 27, delay: '1.9s' },
];

export const CONSTELLATION_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 2],
  [0, 3],
  [1, 3],
  [2, 4],
  [3, 4],
];
