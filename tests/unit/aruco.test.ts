import { describe, expect, it } from 'vitest';
import { CODES, CORNERS, poseFromCorners, project } from '~/lib/aruco/pose';

describe('pose of a marker', () => {
  it.each([[0, 0], [30, 0], [0, 25], [-40, 20], [55, -35]])('gives back the angle it was drawn with, yaw %d and pitch %d', (yaw, pitch) => {
    const [a, b] = [yaw, pitch].map((d) => (d * Math.PI) / 180);
    const { tilt, position } = poseFromCorners(CORNERS.map(([x, y]) => project(x, y, a, b, 132)), 132);
    expect(tilt).toBeCloseTo((Math.acos(Math.cos(a) * Math.cos(b)) * 180) / Math.PI, 3);
    expect(Math.hypot(...position)).toBeCloseTo((2.5 * 0.1) / 0.6, 5);
  });
  it('has a black border around the 16 cells of every code', () => {
    for (const code of CODES) {
      expect(code).toHaveLength(36);
      [...code].forEach((bit, i) => {
        const border = i < 6 || i > 29 || i % 6 === 0 || i % 6 === 5;
        if (border) expect(bit).toBe('0');
      });
    }
    expect(new Set(CODES).size).toBe(CODES.length);
  });
});
