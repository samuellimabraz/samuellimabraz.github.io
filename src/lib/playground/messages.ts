import type { Examples, Neuron, Picture } from './session';
import type { Settings } from './settings';

export type Status = 'ready' | 'training' | 'paused' | 'finished' | 'diverged';

export type ToWorker =
  /** a new network with these settings, stopped */
  | { type: 'reset'; settings: Settings }
  | { type: 'train'; settings: Settings; fresh: boolean; onePass?: boolean }
  | { type: 'pause' }
  | { type: 'choose'; neuron: Neuron | null }
  | { type: 'switch'; neuron: Neuron; on: boolean };

export interface FromWorker {
  settings: Settings;
  status: Status;
  picture: Picture;
  history: { train: number[]; test: number[] };
  /** only when the examples are new */
  examples?: Examples;
}
