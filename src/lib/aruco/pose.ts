/**
 * An ArUco marker seen by a pinhole camera, and the way back from its four corners in the image to its pose.
 * Units are meters. The image is a square of side "width", with the focal length written as a multiple of it.
 */
export type Vec = [number, number, number];
export type Pixel = [number, number];

export const SIZE = 0.1;
export const FOCAL = 2.5;
/** the marker faces the camera from here, and then takes 60% of the image */
const DISTANCE = (FOCAL * SIZE) / 0.6;

/** the 6 by 6 cells of seven markers of the dictionary DICT_4X4, border included, 1 is white */
export const CODES = [
  '000000010110001010000110000100000000',
  '000000000000011110010010010100000000',
  '000000000110000110000100011010000000',
  '000000010010010010001000001100000000',
  '000000001010001000010010011100000000',
  '000000001110010010011000011010000000',
  '000000010010011100000100011100000000',
];

/** projects a point of the marker into the image, for a marker turned by yaw and pitch in radians */
export const project = (x: number, y: number, yaw: number, pitch: number, width: number): Pixel => {
  const depth = -x * Math.sin(yaw);
  const px = x * Math.cos(yaw);
  const py = -y * Math.cos(pitch) - depth * Math.sin(pitch);
  const pz = -y * Math.sin(pitch) + depth * Math.cos(pitch) + DISTANCE;
  return [width / 2 + (FOCAL * width * px) / pz, width / 2 + (FOCAL * width * py) / pz];
};

export const CORNERS: Pixel[] = [
  [-SIZE / 2, SIZE / 2],
  [SIZE / 2, SIZE / 2],
  [SIZE / 2, -SIZE / 2],
  [-SIZE / 2, -SIZE / 2],
];

/** solves a square system of linear equations by elimination */
const solve = (rows: number[][], right: number[]): number[] => {
  const n = right.length;
  const m = rows.map((r, i) => [...r, right[i]!]);
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r]![i]!) > Math.abs(m[best]![i]!)) best = r;
    [m[i], m[best]] = [m[best]!, m[i]!];
    for (let r = i + 1; r < n; r++) {
      const f = m[r]![i]! / m[i]![i]!;
      for (let c = i; c <= n; c++) m[r]![c]! -= f * m[i]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = m[i]![n]!;
    for (let c = i + 1; c < n; c++) sum -= m[i]![c]! * x[c]!;
    x[i] = sum / m[i]![i]!;
  }
  return x;
};

const length = (v: Vec) => Math.hypot(...v);
const scale = (v: Vec, s: number): Vec => [v[0] * s, v[1] * s, v[2] * s];

export interface Pose {
  /** directions of the axes of the marker, as the camera sees them */
  x: Vec;
  y: Vec;
  z: Vec;
  position: Vec;
  /** degrees between the marker and the camera, 0 when they face each other */
  tilt: number;
}

/**
 * The four corners give a homography. Without the camera matrix, its first two columns are the first two columns of the
 * rotation, the third one is the position, and the last axis is their cross product.
 */
export const poseFromCorners = (corners: Pixel[], width: number): Pose => {
  const rows: number[][] = [];
  const right: number[] = [];
  corners.forEach(([u, v], i) => {
    const [X, Y] = CORNERS[i]!;
    const x = (u - width / 2) / (FOCAL * width);
    const y = (v - width / 2) / (FOCAL * width);
    rows.push([X, Y, 1, 0, 0, 0, -x * X, -x * Y], [0, 0, 0, X, Y, 1, -y * X, -y * Y]);
    right.push(x, y);
  });
  const h = [...solve(rows, right), 1];
  const column = (i: number): Vec => [h[i]!, h[i + 3]!, h[i + 6]!];
  const s = 2 / (length(column(0)) + length(column(1)));
  const x = scale(column(0), s);
  const y = scale(column(1), s);
  const z: Vec = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const cosine = Math.min(1, Math.abs(z[2]) / length(z));
  return { x, y, z, position: scale(column(2), s), tilt: (Math.acos(cosine) * 180) / Math.PI };
};
