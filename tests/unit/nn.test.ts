import { beforeEach, describe, expect, it } from 'vitest';
import { NeuralNetwork, getActivation, getInitializerForActivation, getOptimizer, type Gradients } from '~/lib/nn';
import { repeatable } from './random';

beforeEach(() => repeatable());

const network = (hidden: string, output = 'linear', loss = 'mse', outputs = 2) =>
  NeuralNetwork.fromConfig({ inputDim: 2, hiddenDims: [5, 4], outputDim: outputs, hiddenActivations: [hidden, hidden], outputActivation: output, useBias: true, weightInitializer: 'xavier', optimizer: 'sgd', loss });

const X = [[0.3, -0.7], [-0.9, 0.2], [0.5, 0.8], [-0.4, -0.6]];
const targets = (outputs: number) => X.map(([a, b]) => Array.from({ length: outputs }, (_, i) => 0.2 + 0.3 * Math.abs(i ? a : b)));

/** changes each weight a little and compares how much the loss really changes with the gradient */
const largestGradientError = (net: NeuralNetwork, Y: number[][]) => {
  const { gradients } = net.batchGradients(X, Y);
  const h = 1e-5;
  let worst = 0;
  const check = (values: number[], i: number, expected: number) => {
    const before = values[i];
    values[i] = before + h;
    const up = net.computeCost(net.predict(X), Y);
    values[i] = before - h;
    const down = net.computeCost(net.predict(X), Y);
    values[i] = before;
    const real = (up - down) / (2 * h);
    worst = Math.max(worst, Math.abs(real - expected) / Math.max(1e-3, Math.abs(real) + Math.abs(expected)));
  };
  net.getLayers().forEach((layer, l) => {
    layer.weights.forEach((row, r) => row.forEach((_, c) => check(row, c, gradients[l].dWeights[r][c])));
    layer.bias.forEach((_, k) => check(layer.bias, k, gradients[l].dBias[k]));
  });
  return worst;
};

describe('gradients', () => {
  it.each(['tanh', 'relu', 'sigmoid', 'linear'])('match the real change of the loss with %s', (activation) => {
    expect(largestGradientError(network(activation), targets(2))).toBeLessThan(1e-4);
  });
  it.each(['mse', 'mae', 'cross_entropy', 'binary_cross_entropy'])('match the real change of the loss with %s', (loss) => {
    const net = network('tanh', 'sigmoid', loss, 3);
    expect(largestGradientError(net, targets(3))).toBeLessThan(1e-4);
  });
  it('stay correct with a neuron turned off', () => {
    const net = network('tanh');
    net.getLayers()[0].setNeuronEnabled(2, false);
    expect(largestGradientError(net, targets(2))).toBeLessThan(1e-4);
  });
});

describe('optimizers', () => {
  const gradient = (w: number): Gradients => ({ dWeights: [[2 * (w - 3)]], dBias: [0] });
  it.each([['sgd', 0.1], ['sgd_momentum', 0.02], ['rmsprop', 0.05], ['adam', 0.1], ['adagrad', 0.9], ['vsgd', 0.1]] as const)('%s goes to the lowest point of a parabola', (name, learningRate) => {
    const optimizer = getOptimizer(name, { learningRate });
    let w = -2;
    for (let i = 0; i < 600; i++) w = optimizer.update([[w]], [0], gradient(w)).newWeights[0][0];
    expect(w).toBeCloseTo(3, 0);
  });
});

describe('training', () => {
  const samples = Array.from({ length: 64 }, (_, i) => [((i % 8) / 7) * 2 - 1, (Math.floor(i / 8) / 7) * 2 - 1]);
  const surface = samples.map(([x, y]) => [x * x - y * y]);
  const config = { learningRate: 0.02, numEpochs: 60, batchSize: 8 };
  const model = () => NeuralNetwork.fromConfig({ inputDim: 2, hiddenDims: [8], outputDim: 1, hiddenActivations: ['tanh'], outputActivation: 'linear', useBias: true, weightInitializer: 'xavier', optimizer: 'adam' });

  it('learns a saddle', async () => {
    const history = await model().train(samples, surface, config);
    expect(history.loss).toHaveLength(60);
    expect(history.loss.at(-1)!).toBeLessThan(history.loss[0] * 0.05);
    expect(history.diverged).toBe(false);
  });
  it('uses every sample once in each pass, in a new order', () => {
    const net = model();
    const seen: number[] = [];
    const original = net.trainBatch.bind(net);
    net.trainBatch = (x, y) => {
      seen.push(...x.map((s) => samples.indexOf(s)));
      return original(x, y);
    };
    net.trainEpoch(samples, surface, 10);
    net.trainEpoch(samples, surface, 10);
    const [first, second] = [seen.slice(0, 64), seen.slice(64)];
    expect([...first].sort((a, b) => a - b)).toEqual(samples.map((_, i) => i));
    expect([...second].sort((a, b) => a - b)).toEqual(samples.map((_, i) => i));
    expect(second).not.toEqual(first);
  });
  it('stops when it is asked to, and continues from there', async () => {
    const net = model();
    let passes = 0;
    const half = await net.train(samples, surface, config, null, () => passes++, undefined, () => passes < 10);
    expect(half.epochs.at(-1)).toBe(9);
    const all = await net.train(samples, surface, { ...config, numEpochs: 20, startEpoch: 10 });
    expect(all.epochs).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });
  it('says when the values ran away', async () => {
    const net = NeuralNetwork.fromConfig({ inputDim: 2, hiddenDims: [8], outputDim: 1, hiddenActivations: ['relu'], outputActivation: 'linear', useBias: true, optimizer: 'sgd' });
    const history = await net.train(samples, surface, { learningRate: 50, numEpochs: 200, batchSize: 8 });
    expect(history.diverged).toBe(true);
    expect(history.epochs.length).toBeLessThan(200);
  });
  it('refuses values that make no sense', async () => {
    await expect(model().train(samples, surface, { ...config, learningRate: 0 })).rejects.toThrow(RangeError);
    expect(() => model().trainEpoch(samples, surface, 0)).toThrow(RangeError);
    expect(() => model().trainEpoch(samples, surface.slice(1), 8)).toThrow(RangeError);
  });
});

describe('layers', () => {
  it('chooses the starting weights from the activation, also when the code is minified', () => {
    for (const name of ['relu', 'sigmoid', 'tanh', 'linear']) expect(getActivation(name).name).toBe(name);
    expect(getInitializerForActivation('tanh').constructor).not.toBe(getInitializerForActivation('relu').constructor);
  });
  it('gives back the same answer when a neuron is turned on again', () => {
    const net = network('tanh');
    const before = net.forward(X[0]);
    net.getLayers()[1].setNeuronEnabled(0, false);
    expect(net.activations(X[0])[1][0]).toBe(0);
    expect(net.forward(X[0])).not.toEqual(before);
    net.getLayers()[1].setNeuronEnabled(0, true);
    expect(net.forward(X[0])).toEqual(before);
  });
});
