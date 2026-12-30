import { describe, expect, it } from 'vitest';
import { FIGURES } from '~/components/figures';
import { ERROR, GRADIENT, OUTPUT, PATCHES } from '~/components/figures/convolution';
import { Pen } from '~/lib/ink/pen';

describe.each(Object.entries(FIGURES))('the figure "%s"', (_, draw) => {
  const figure = draw();
  const svg = figure.panels.map((p) => p?.svg ?? '').join('');

  it('has a track for every part that moves, and uses every track', () => {
    const used = new Set([...svg.matchAll(/data-track="(\w+)"/g)].map((m) => m[1]!));
    expect([...used].sort()).toEqual(Object.keys(figure.tracks).sort());
  });
  it('has something to show in every step of every track', () => {
    for (const track of Object.values(figure.tracks)) {
      expect(track.steps).toHaveLength(figure.steps.length);
      for (const step of track.steps) expect(step.length).toBeGreaterThan(0);
    }
    for (const step of figure.steps) expect(step.seconds).toBeGreaterThan(0);
  });
  it('only names steps that exist', () => {
    const named = [...svg.matchAll(/data-in="([\d ]+)"/g)].flatMap((m) => m[1]!.split(' ').map(Number));
    for (const n of named) expect(n >= 1 && n <= figure.steps.length).toBe(true);
    expect(figure.still).toBeLessThan(figure.steps.length);
  });
  it('never turns more than a little between two moments', () => {
    for (const [name, track] of Object.entries(figure.tracks)) {
      if (track.kind !== 'move') continue;
      const turns = track.steps.flat().map((p) => p[3] ?? 0);
      const largest = Math.max(...turns.slice(1).map((t, i) => Math.abs(t - turns[i]!)));
      expect(largest, name).toBeLessThan(30);
    }
  });
  it('has no broken number', () => {
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    expect(JSON.stringify(figure.tracks)).not.toMatch(/null|NaN/);
  });
  it('is the same in every build', () => {
    expect(draw().panels.map((p) => p?.svg)).toEqual(figure.panels.map((p) => p?.svg));
  });
});

describe('the ink', () => {
  it('repeats for the same seed and changes for another one', () => {
    const line = (seed: number) => new Pen(seed).line([[0, 0], [100, 40]]);
    expect(line(3)).toBe(line(3));
    expect(line(3)).not.toBe(line(4));
  });
});

describe('the convolution of the figure', () => {
  it('has one row for each of the 16 windows', () => {
    expect(PATCHES).toHaveLength(16);
    expect(PATCHES.every((row) => row.length === 9)).toBe(true);
    // the first window is the top left corner of the seven
    expect(PATCHES[0]).toEqual([0, 0, 0, 0, 1, 1, 0, 0, 0]);
    expect(OUTPUT[0]).toEqual([1, 0]);
  });
  it('gives the gradient of half the squared error', () => {
    // measured by moving each weight a little, with the error as a function of the weights
    const target = OUTPUT.map((o, i) => o.map((v, k) => v - ERROR[i]![k]!));
    const loss = (weights: number[], k: number) => PATCHES.reduce((sum, row, i) => sum + (row.reduce((s, v, j) => s + v * weights[j]!, 0) - target[i]![k]!) ** 2 / 2, 0);
    const filters = [[-1, 0, 1, -1, 0, 1, -1, 0, 1], [-1, -1, -1, 0, 0, 0, 1, 1, 1]];
    filters.forEach((f, k) => f.forEach((_, j) => {
      const moved = (by: number) => f.map((v, n) => (n === j ? v + by : v));
      expect(GRADIENT[j]![k]!).toBeCloseTo((loss(moved(1e-4), k) - loss(moved(-1e-4), k)) / 2e-4, 5);
    }));
  });
});
