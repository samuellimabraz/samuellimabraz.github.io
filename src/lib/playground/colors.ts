/** blue below the average, white on it, orange above it */
const RAMP = [
  [18, 74, 128],
  [70, 150, 214],
  [236, 240, 236],
  [255, 160, 70],
  [196, 78, 8],
];

/** color of a value between 0 and 1, as red, green and blue from 0 to 255 */
export const colorOf = (value: number): [number, number, number] => {
  const v = Math.max(0, Math.min(1, value || 0)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(v));
  const [a, b] = [RAMP[i], RAMP[i + 1]];
  return [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * (v - i)) as [number, number, number];
};

/** where a value sits in the ramp. The answers of the neurons have the range of their activation */
export const toneOfSurface = (value: number) => value / 3.4 + 0.5;
export const toneOfNeuron = (value: number, activation: string) => (activation === 'sigmoid' ? value : activation === 'tanh' ? value / 2 + 0.5 : value / 4.8 + 0.5);
