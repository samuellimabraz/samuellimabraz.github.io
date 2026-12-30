/** One network and its examples. It has no page and no clock, so it can run in a worker and in the tests */
import { NeuralNetwork, StandardScaler, generateData, getFunctionByName, splitTrainTest, type GeneratedData } from '~/lib/nn';
import { SURFACES, dataKey, type Settings } from './settings';

/** points on each side of the grid where the answers are drawn */
export const GRID = 25;
export const GRID_POINTS: [number, number][] = Array.from({ length: GRID * GRID }, (_, k) => [((k % GRID) / (GRID - 1)) * 2 - 1, (Math.floor(k / GRID) / (GRID - 1)) * 2 - 1]);

export interface Neuron {
  layer: number;
  index: number;
}

/** how good the answers are. The error is the mean squared error and the fit is R squared, 1 is perfect */
export interface Score {
  error: number;
  fit: number;
}

export interface Picture {
  pass: number;
  diverged: boolean;
  /** answer of the network on the grid */
  surface: Float32Array;
  /** answer of every hidden neuron on the grid, by layer */
  neurons: Float32Array[][];
  /** weights of every layer, one row for each neuron */
  weights: number[][][];
  off: Neuron[];
  train: Score;
  test: Score;
  /** scores on the test examples without the chosen neuron */
  without: Score | null;
}

export interface Examples {
  train: Float32Array;
  test: Float32Array;
}

const score = (predictions: number[][], targets: number[][]): Score => {
  const mean = targets.reduce((a, [t]) => a + t, 0) / targets.length;
  let error = 0;
  let spread = 0;
  targets.forEach(([t], i) => {
    error += (t - predictions[i][0]) ** 2;
    spread += (t - mean) ** 2;
  });
  return { error: error / targets.length, fit: spread ? 1 - error / spread : 0 };
};

export class Session {
  pass = 0;
  diverged = false;
  readonly history: { train: number[]; test: number[] } = { train: [], test: [] };
  private network!: NeuralNetwork;
  private data!: { train: GeneratedData; test: GeneratedData };
  private key = '';

  constructor(readonly settings: Settings, previous?: Session) {
    this.key = dataKey(settings);
    this.data = previous?.key === this.key ? previous.data : this.makeData();
    this.network = NeuralNetwork.fromConfig({
      inputDim: 2,
      hiddenDims: settings.layers.map((l) => l.neurons),
      outputDim: 1,
      hiddenActivations: settings.layers.map((l) => l.activation),
      outputActivation: 'linear',
      useBias: true,
      layerInitializers: [...settings.layers.map((l) => l.start), 'xavier'],
      optimizer: settings.optimizer,
      loss: 'mse',
    });
    this.network.setOptimizer(settings.optimizer, { learningRate: settings.learningRate });
  }

  /** the surface is measured between -1 and 1 on both sides, and its height is scaled so all of them are equally hard to start */
  private makeData() {
    const { surface, samples, noise, testShare } = this.settings;
    const range = SURFACES.find((s) => s.id === surface)!.range;
    const raw = generateData(surface, samples, [-range, range], [-range, range], 0);
    const height = getFunctionByName(surface);
    const scaler = new StandardScaler();
    scaler.fitY(GRID_POINTS.map(([x, y]) => [height(x * range, y * range)]));
    const X = raw.X.map((p) => p.map((v) => v / range));
    const Y = scaler.transformY(raw.Y).map(([y]) => [y + noise * gaussian()]);
    const { trainData, testData } = splitTrainTest({ X, Y }, testShare);
    return { train: trainData, test: testData };
  }

  get finished() {
    return this.diverged || this.pass >= this.settings.passes;
  }

  /** trains for one pass over the examples */
  step(): void {
    if (this.diverged) return;
    const { train, test } = this.data;
    this.network.trainEpoch(train.X, train.Y, this.settings.batchSize);
    this.pass++;
    const errors = { train: score(this.network.predict(train.X), train.Y).error, test: score(this.network.predict(test.X), test.Y).error };
    this.diverged = !Number.isFinite(errors.train) || errors.train > 1e4;
    if (this.diverged) return;
    this.history.train.push(errors.train);
    this.history.test.push(errors.test);
  }

  setNeuron({ layer, index }: Neuron, on: boolean): void {
    this.network.getLayers()[layer].setNeuronEnabled(index, on);
  }

  private isOff({ layer, index }: Neuron) {
    return !this.network.getLayers()[layer].isNeuronEnabled(index);
  }

  picture(chosen: Neuron | null): Picture {
    const { layers } = this.settings;
    const { train, test } = this.data;
    const surface = new Float32Array(GRID_POINTS.length);
    const neurons = layers.map((l) => Array.from({ length: l.neurons }, () => new Float32Array(GRID_POINTS.length)));
    GRID_POINTS.forEach((point, k) => {
      const answers = this.network.activations(point);
      neurons.forEach((layer, l) => layer.forEach((n, i) => (n[k] = answers[l][i])));
      surface[k] = answers[layers.length][0];
    });

    let without: Score | null = null;
    if (chosen && !this.isOff(chosen)) {
      this.setNeuron(chosen, false);
      without = score(this.network.predict(test.X), test.Y);
      this.setNeuron(chosen, true);
    }
    return {
      pass: this.pass,
      diverged: this.diverged,
      surface,
      neurons,
      weights: this.network.getLayers().map((l) => l.weights.map((row) => [...row])),
      off: layers.flatMap((l, layer) => Array.from({ length: l.neurons }, (_, index) => ({ layer, index })).filter((n) => this.isOff(n))),
      train: score(this.network.predict(train.X), train.Y),
      test: score(this.network.predict(test.X), test.Y),
      without,
    };
  }

  /** the examples as x, y, height, one after the other */
  examples(): Examples {
    const flat = ({ X, Y }: GeneratedData) => new Float32Array(X.flatMap(([x, y], i) => [x, y, Y[i][0]]));
    return { train: flat(this.data.train), test: flat(this.data.test) };
  }
}

const gaussian = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
