/** What a visitor can set in the playground. The page and the worker share these names and limits */
export const SURFACES = [
  { id: 'sine', name: 'Waves', range: 3 },
  { id: 'saddle', name: 'Saddle', range: 3 },
  { id: 'circle', name: 'Bowl', range: 3 },
  { id: 'rosenbrock', name: 'Valley', range: 1.6 },
] as const;

export const ACTIVATIONS = [
  { id: 'tanh', name: 'Tanh' },
  { id: 'relu', name: 'ReLU' },
  { id: 'sigmoid', name: 'Sigmoid' },
  { id: 'linear', name: 'Linear' },
] as const;

export const STARTS = [
  { id: 'xavier', name: 'Xavier' },
  { id: 'xavier_uniform', name: 'Xavier uniform' },
  { id: 'he', name: 'He' },
  { id: 'random', name: 'Very small' },
  { id: 'zero', name: 'All zero' },
] as const;

export const OPTIMIZERS = [
  { id: 'adam', name: 'Adam' },
  { id: 'rmsprop', name: 'RMSProp' },
  { id: 'sgd_momentum', name: 'SGD with momentum' },
  { id: 'sgd', name: 'SGD' },
  { id: 'adagrad', name: 'Adagrad' },
  { id: 'vsgd', name: 'VSGD' },
] as const;

export const LIMITS = {
  layers: { min: 1, max: 4 },
  neurons: { min: 1, max: 8 },
  samples: { min: 50, max: 1000, step: 50 },
  noise: { min: 0, max: 1, step: 0.05 },
  testShare: { min: 0.1, max: 0.5, step: 0.05 },
  /** powers of ten */
  learningRate: { min: -4, max: -0.5, step: 0.1 },
  /** powers of two */
  batchSize: { min: 0, max: 7, step: 1 },
  passes: { min: 50, max: 1000, step: 50 },
} as const;

export interface LayerSettings {
  neurons: number;
  activation: string;
  start: string;
}

export interface Settings {
  surface: string;
  samples: number;
  noise: number;
  /** share of the samples that the network never sees while it trains */
  testShare: number;
  layers: LayerSettings[];
  optimizer: string;
  learningRate: number;
  batchSize: number;
  passes: number;
}

export const DEFAULTS: Settings = {
  surface: 'sine',
  samples: 300,
  noise: 0.1,
  testShare: 0.2,
  layers: [
    { neurons: 6, activation: 'tanh', start: 'xavier' },
    { neurons: 6, activation: 'tanh', start: 'xavier' },
  ],
  optimizer: 'adam',
  learningRate: 0.01,
  batchSize: 16,
  passes: 200,
};

/** the examples only depend on these, so changing the network keeps the same examples and two runs can be compared */
export const dataKey = (s: Settings) => JSON.stringify([s.surface, s.samples, s.noise, s.testShare]);
/** the number of passes is not here, because a run can always go on for longer */
export const runKey = (s: Settings) => JSON.stringify([dataKey(s), s.layers, s.optimizer, s.learningRate, s.batchSize]);
