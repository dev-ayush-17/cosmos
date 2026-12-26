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
  { x: 0.16, y: 0.42, size: 28, delay: '0s' },
  { x: 0.29, y: 0.29, size: 26, delay: '0.8s' },
  { x: 0.44, y: 0.36, size: 30, delay: '1.3s' },
  { x: 0.62, y: 0.28, size: 25, delay: '2.1s' },
  { x: 0.78, y: 0.39, size: 27, delay: '2.6s' },
  { x: 0.24, y: 0.68, size: 25, delay: '0.5s' },
  { x: 0.41, y: 0.64, size: 27, delay: '1.7s' },
  { x: 0.60, y: 0.56, size: 26, delay: '1.1s' },
  { x: 0.76, y: 0.70, size: 28, delay: '2.3s' },
];

export const CONSTELLATION_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [2, 6],
  [6, 7],
  [3, 7],
  [7, 8],
  [4, 8],
];
