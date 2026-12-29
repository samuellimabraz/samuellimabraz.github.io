import { beforeEach, describe, expect, it } from 'vitest';
import { GRID, Session } from '~/lib/playground/session';
import { DEFAULTS, OPTIMIZERS, SURFACES, runKey, type Settings } from '~/lib/playground/settings';
import { repeatable } from './random';

beforeEach(() => repeatable(7));
const settings = (changes: Partial<Settings> = {}): Settings => ({ ...structuredClone(DEFAULTS), ...changes });
const train = (session: Session) => {
  while (!session.finished) session.step();
  return session.picture(null);
};

describe('a session of the playground', () => {
  it.each(SURFACES.map((s) => s.id))('learns the surface %s with the settings that open the page', (surface) => {
    const { train: seen, test } = train(new Session(settings({ surface })));
    expect(seen.fit).toBeGreaterThan(0.93);
    expect(test.fit).toBeGreaterThan(0.9);
  });
  it.each(OPTIMIZERS.map((o) => o.id))('gets better with %s', (optimizer) => {
    const session = new Session(settings({ optimizer, passes: 60 }));
    train(session);
    expect(session.history.test.at(-1)!).toBeLessThan(session.history.test[0]);
  });
  it('separates the examples as asked', () => {
    const { train: seen, test } = new Session(settings({ samples: 200, testShare: 0.3 })).examples();
    expect(seen.length / 3).toBe(140);
    expect(test.length / 3).toBe(60);
  });
  it('keeps the same examples when only the network changes', () => {
    const first = new Session(settings());
    const second = new Session(settings({ optimizer: 'sgd' }), first);
    const third = new Session(settings({ samples: 350 }), second);
    expect(second.examples()).toEqual(first.examples());
    expect(third.examples().train.length).not.toBe(first.examples().train.length);
  });
  it('measures what a neuron adds without leaving it off', () => {
    const session = new Session(settings({ passes: 60 }));
    train(session);
    const chosen = { layer: 0, index: 1 };
    const { without, test, off } = session.picture(chosen);
    expect(without!.error).not.toBe(test.error);
    expect(off).toEqual([]);
    session.setNeuron(chosen, false);
    const picture = session.picture(chosen);
    expect(picture.off).toEqual([chosen]);
    expect(picture.test.error).toBeCloseTo(without!.error, 10);
    expect(picture.neurons[0][1]).toEqual(new Float32Array(GRID * GRID));
  });
  it('stops by itself when the values run away', () => {
    const layers = [{ neurons: 8, activation: 'relu', start: 'he' }];
    const session = new Session(settings({ layers, optimizer: 'sgd_momentum', learningRate: 5, surface: 'rosenbrock' }));
    train(session);
    expect(session.diverged).toBe(true);
    expect(session.history.train.every(Number.isFinite)).toBe(true);
  });
  it('can go on for longer without starting again', () => {
    expect(runKey(settings({ passes: 900 }))).toBe(runKey(settings()));
    expect(runKey(settings({ learningRate: 0.02 }))).not.toBe(runKey(settings()));
  });
});
