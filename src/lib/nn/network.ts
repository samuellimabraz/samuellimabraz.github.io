import { type ActivationFn, getActivation } from './activation';
import { Layer } from './layer';
import type { WeightInitializer } from './initializers';
import { type Gradients, type Optimizer, type OptimizerConfig, getOptimizer } from './optimizers';
import { type Loss, getLoss } from './loss';

/**
 * Configuration for creating a neural network
 */
export interface NetworkConfig {
    /**
     * Dimension of the input layer
     */
    inputDim: number;

    /**
     * Dimensions of hidden layers
     */
    hiddenDims: number[];

    /**
     * Dimension of the output layer
     */
    outputDim: number;

    /**
     * Activation functions for hidden layers
     */
    hiddenActivations: string[];

    /**
     * Activation function for the output layer
     */
    outputActivation: string;

    /**
     * Whether to use bias terms in layers
     */
    useBias: boolean;

    /**
     * Global weight initializer for all layers
     */
    weightInitializer?: string;

    /**
     * Specific initializers for each layer
     */
    layerInitializers?: string[];

    /**
     * Optimizer to use for training
     */
    optimizer?: string;

    /**
     * Loss function to use for training
     */
    loss?: string;
}

/**
 * Configuration for the training process
 */
export interface TrainingConfig {
    /**
     * Learning rate for optimization
     */
    learningRate: number;

    /**
     * Number of training epochs
     */
    numEpochs: number;

    /**
     * Batch size for mini-batch training
     */
    batchSize: number;

    /**
     * Starting epoch number (for continued training)
     */
    startEpoch?: number;
}

/**
 * Training history to track performance over time
 */
export interface TrainingHistory {
    /**
     * Loss values per epoch
     */
    loss: number[];

    /**
     * Gradient norm per epoch
     */
    gradientNorm: number[];

    /**
     * Tracked weights for visualization
     */
    selectedWeightsTrace: number[][];

    /**
     * Epoch numbers
     */
    epochs: number[];

    /**
     * Model predictions at specific epochs
     */
    predictions: number[][][];

    /**
     * Loss on the test data per epoch, empty when there is no test data
     */
    testLoss: number[];

    /**
     * True when the values grew without limit and the training stopped
     */
    diverged: boolean;
}

/**
 * Network parameters structure
 */
export interface NetworkParameters {
    /**
     * Weights for all layers
     */
    weights: number[][][];

    /**
     * Biases for all layers
     */
    biases: number[][];
}

/**
 * Network gradients structure
 */
export interface NetworkGradients {
    /**
     * Weight gradients for all layers
     */
    dWeights: number[][][];

    /**
     * Bias gradients for all layers
     */
    dBiases: number[][];
}

/**
 * Neural Network implementation with fully connected layers
 */
export class NeuralNetwork {
    private layers: Layer[] = [];
    private useBias: boolean;
    private history: TrainingHistory;
    private weightInitializer?: string;
    private layerInitializers?: string[];
    private optimizerName?: string;
    private optimizerConfig: Partial<OptimizerConfig> = {};
    private layerOptimizers: Optimizer[] = [];
    private loss: Loss;

    /**
     * Create a new neural network
     * @param useBias Whether to use bias terms in layers
     * @param weightInitializer Global weight initializer name
     * @param optimizerName Name of the optimizer to use
     * @param layerInitializers Specific initializers for each layer
     * @param lossName Name of the loss function
     */
    constructor(
        useBias: boolean = true,
        weightInitializer?: string,
        optimizerName: string = 'sgd',
        layerInitializers?: string[],
        lossName: string = 'mse'
    ) {
        this.useBias = useBias;
        this.weightInitializer = weightInitializer;
        this.layerInitializers = layerInitializers;
        this.optimizerName = optimizerName;
        this.loss = getLoss(lossName);
        this.history = {
            loss: [],
            gradientNorm: [],
            selectedWeightsTrace: [],
            epochs: [],
            predictions: [],
            testLoss: [],
            diverged: false
        };
    }

    /**
     * Add a layer to the network
     * @param outputDim Number of neurons in the layer
     * @param activation Activation function for the layer
     * @param inputDim Optional input dimension (required for first layer)
     * @param layerIndex Optional index of the layer for initializer selection
     */
    addLayer(
        outputDim: number,
        activation: ActivationFn,
        inputDim?: number,
        layerIndex?: number
    ): void {
        if (!this.layers.length && inputDim === undefined) {
            throw new Error('Input dimension must be specified for the first layer');
        }
        if (inputDim === undefined) {
            const prevLayer = this.layers[this.layers.length - 1];
            inputDim = prevLayer.getParameters().weights.length; // Output dim of prev layer is rows in weight matrix
        }

        let layerInitializer = this.weightInitializer;
        if (this.layerInitializers && layerIndex !== undefined && layerIndex < this.layerInitializers.length) {
            layerInitializer = this.layerInitializers[layerIndex];
        }

        const layer = new Layer(inputDim, outputDim, activation, this.useBias, layerInitializer);
        this.layers.push(layer);

        // Create an optimizer for this new layer if an optimizer type has been set
        if (this.optimizerName) {
            this.layerOptimizers.push(getOptimizer(this.optimizerName, this.optimizerConfig));
        } else {
            // Add a default optimizer if none set yet (e.g. SGD)
            this.layerOptimizers.push(getOptimizer('sgd', { learningRate: 0.01 }));
        }
    }

    /**
     * Perform forward pass through the network
     * @param input Input sample
     * @returns Network output
     */
    forward(input: number[]): number[] {
        let A = [...input];
        for (const layer of this.layers) {
            A = layer.forward(A);
        }
        return A;
    }

    /**
     * Make predictions for multiple input samples
     * @param X Input samples
     * @returns Predictions for all samples
     */
    predict(X: number[][]): number[][] {
        return X.map(x => this.forward(x));
    }

    /**
     * Compute the cost between predictions and targets
     * @param predictions Network predictions
     * @param targets Target values
     * @returns Loss value
     */
    computeCost(predictions: number[][], targets: number[][]): number {
        return this.loss.forward(predictions, targets);
    }

    /**
     * Perform backward pass (backpropagation) through the network
     * @param X_sample Input sample
     * @param Y_sample Target sample
     * @returns Network output, output gradient and layer gradients
     */
    backward(X_sample: number[], Y_sample: number[]): { output: number[], dOutput: number[], layerGradients: Gradients[] } {
        const networkOutput = this.forward(X_sample);
        const lossGradientVsOutput = this.loss.backward([networkOutput], [Y_sample])[0];

        const allLayerGradients: Gradients[] = [];
        let dA_prev = [...lossGradientVsOutput]; // Gradient of loss wrt activation of current layer (starting from output)

        for (let i = this.layers.length - 1; i >= 0; i--) {
            const { dInput, gradients: layerGrad } = this.layers[i].backward(dA_prev);
            allLayerGradients.unshift(layerGrad);
            dA_prev = dInput; // Gradient of loss wrt activation of previous layer
        }
        return { output: networkOutput, dOutput: lossGradientVsOutput, layerGradients: allLayerGradients };
    }

    /**
     * Set the optimizer for the network
     * @param optimizerName Name of the optimizer
     * @param config Configuration for the optimizer
     */
    setOptimizer(optimizerName: string, config: Partial<OptimizerConfig> = {}): void {
        this.optimizerName = optimizerName;
        this.optimizerConfig = config; // Store config (e.g. learningRate)
        this.layerOptimizers = []; // Clear existing optimizers
        for (let i = 0; i < this.layers.length; i++) {
            this.layerOptimizers.push(getOptimizer(this.optimizerName, this.optimizerConfig));
        }
    }

    /**
     * Update network parameters based on computed gradients
     * @param allLayerGradients Gradients for all layers
     */
    updateParameters(allLayerGradients: Gradients[]): void {
        if (allLayerGradients.length !== this.layers.length || allLayerGradients.length !== this.layerOptimizers.length) {
            throw new Error('Mismatch between gradients, layers, or optimizers count.');
        }

        for (let i = 0; i < this.layers.length; i++) {
            const layer = this.layers[i];
            const optimizer = this.layerOptimizers[i];
            const gradients = allLayerGradients[i];
            const currentParams = layer.getParameters();

            const { newWeights, newBias } = optimizer.update(
                currentParams.weights,
                currentParams.bias,
                gradients
            );
            layer.setParameters({ weights: newWeights, bias: newBias });
        }
    }

    /**
     * Reinitialize weights of specific or all layers
     * @param initializer Weight initializer to use
     * @param layerIndex Optional index of layer to reinitialize
     */
    reinitializeWeights(initializer?: string | WeightInitializer, layerIndex?: number): void {
        if (layerIndex !== undefined && layerIndex >= 0 && layerIndex < this.layers.length) {
            this.layers[layerIndex].reinitializeWeights(initializer);
            if (typeof initializer === 'string' && this.layerInitializers) {
                while (this.layerInitializers.length <= layerIndex) {
                    this.layerInitializers.push(this.weightInitializer || 'he');
                }
                this.layerInitializers[layerIndex] = initializer;
            }
        } else {
            for (const layer of this.layers) {
                layer.reinitializeWeights(initializer);
            }
            if (typeof initializer === 'string') {
                this.weightInitializer = initializer;
                if (!this.layerInitializers || this.layerInitializers.length !== this.layers.length) {
                    this.layerInitializers = Array(this.layers.length).fill(initializer);
                }
            }
        }
    }

    /**
     * Set initializer for a specific layer
     * @param layerIndex Index of the layer
     * @param initializerName Name of the initializer
     */
    setLayerInitializer(layerIndex: number, initializerName: string): void {
        if (layerIndex >= 0 && layerIndex < this.layers.length) {
            if (!this.layerInitializers || this.layerInitializers.length !== this.layers.length) {
                this.layerInitializers = this.layers.map((_, idx) =>
                    this.layerInitializers?.[idx] || this.weightInitializer || 'he'
                );
            }
            while (this.layerInitializers.length <= layerIndex) { // Should not happen if sized above
                this.layerInitializers.push(this.weightInitializer || 'he');
            }
            this.layerInitializers[layerIndex] = initializerName;
            this.layers[layerIndex].reinitializeWeights(initializerName);
        }
    }

    /**
     * Compute the norm of the gradients
     * @param gradients Gradients for all layers
     * @returns Gradient norm
     */
    computeGradientNorm(gradients: Gradients[]): number {
        let totalSum = 0;
        for (const gradientObj of gradients) {
            for (const row of gradientObj.dWeights) {
                for (const val of row) {
                    totalSum += val * val;
                }
            }
            if (this.useBias && gradientObj.dBias) {
                for (const val of gradientObj.dBias) {
                    totalSum += val * val;
                }
            }
        }
        return Math.sqrt(totalSum);
    }

    /**
     * Get the network parameters
     * @returns Network parameters object
     */
    getParameters(): Record<string, number[][] | number[]> {
        const parameters: Record<string, number[][] | number[]> = {};
        for (let i = 0; i < this.layers.length; i++) {
            const layerParams = this.layers[i].getParameters();
            parameters[`W${i + 1}`] = layerParams.weights;
            parameters[`b${i + 1}`] = layerParams.bias;
        }
        return parameters;
    }

    /**
     * Set the network parameters
     * @param parameters Network parameters to set
     */
    setParameters(parameters: Record<string, number[][] | number[]>): void {
        for (let i = 0; i < this.layers.length; i++) {
            const weights = parameters[`W${i + 1}`] as number[][] | undefined;
            const bias = parameters[`b${i + 1}`] as number[] | undefined;
            if (weights && bias) this.layers[i].setParameters({ weights, bias });
        }
    }

    /**
     * Get the layers of the network, from the first hidden layer to the output
     * @returns The layers themselves, not copies
     */
    getLayers(): readonly Layer[] {
        return this.layers;
    }

    /**
     * Forward pass that keeps the answer of every layer
     * @param input Input sample
     * @returns Output of each layer, the last one is the output of the network
     */
    activations(input: number[]): number[][] {
        const outputs: number[][] = [];
        let A = input;
        for (const layer of this.layers) {
            A = layer.forward(A);
            outputs.push(A);
        }
        return outputs;
    }

    /**
     * Get the input dimension of the network
     * @returns Input dimension
     */
    getInputDim(): number {
        if (this.layers.length === 0) return 0;
        return this.layers[0].getParameters().weights[0].length;
    }

    /**
     * Get the training history
     * @returns Training history object
     */
    getHistory(): TrainingHistory {
        return {
            ...this.history,
            loss: [...this.history.loss],
            gradientNorm: [...this.history.gradientNorm],
            epochs: [...this.history.epochs],
            testLoss: [...this.history.testLoss],
        };
    }

    /**
     * Create a network from configuration
     * @param config Network configuration
     * @returns Configured neural network
     */
    static fromConfig(config: NetworkConfig): NeuralNetwork {
        const model = new NeuralNetwork(
            config.useBias,
            config.weightInitializer,
            config.optimizer || 'sgd',
            config.layerInitializers,
            config.loss || 'mse'
        );
        let currentInputDim = config.inputDim;
        for (let i = 0; i < config.hiddenDims.length; i++) {
            const activation = getActivation(config.hiddenActivations[i] || 'tanh');
            model.addLayer(config.hiddenDims[i], activation, currentInputDim, i);
            currentInputDim = config.hiddenDims[i];
        }
        const outputActivation = getActivation(config.outputActivation);
        model.addLayer(config.outputDim, outputActivation, currentInputDim, config.hiddenDims.length);

        return model;
    }

    /**
     * Train the network on a dataset. It stops by itself when the values grow without limit
     * @param X Input features
     * @param Y Target values
     * @param config Training configuration
     * @param gridPointsForViz Optional grid points for visualization
     * @param onEpochEnd Optional callback for epoch end
     * @param testData Optional test data for evaluation
     * @param shouldContinue Optional function to check if training should continue
     * @returns Promise resolving to training history
     */
    async train(
        X: number[][],
        Y: number[][],
        config: TrainingConfig,
        gridPointsForViz: number[][] | null = null,
        onEpochEnd?: (epoch: number, loss: number, progress: number) => void,
        testData?: { X: number[][], Y: number[][] },
        shouldContinue?: () => boolean
    ): Promise<TrainingHistory> {
        if (!this.layers.length) throw new Error('Network has no layers. Add layers before training.');
        if (!(config.learningRate > 0)) throw new RangeError('The learning rate must be larger than 0.');
        if (!(config.numEpochs >= 1)) throw new RangeError('Train for at least one epoch.');

        const startEpoch = config.startEpoch ?? 0;
        if (startEpoch === 0) {
            this.history = {
                loss: [], gradientNorm: [], selectedWeightsTrace: [], epochs: [],
                predictions: [], testLoss: [], diverged: false
            };
        }
        // A new run starts the optimizers again, and a continued one keeps their memory
        if (this.optimizerName && (startEpoch === 0 || this.optimizerConfig.learningRate !== config.learningRate)) {
            this.setOptimizer(this.optimizerName, { ...this.optimizerConfig, learningRate: config.learningRate });
        }

        for (let epoch = startEpoch; epoch < config.numEpochs; epoch++) {
            if (shouldContinue && !shouldContinue()) break;

            const { epochLoss, epochGradientNorm } = this.trainEpoch(X, Y, config.batchSize);
            this.history.loss.push(epochLoss);
            this.history.gradientNorm.push(epochGradientNorm);
            this.history.epochs.push(epoch);
            if (testData) this.history.testLoss.push(this.computeCost(this.predict(testData.X), testData.Y));

            if (epoch % 5 === 0 || epoch === config.numEpochs - 1) {
                this.history.selectedWeightsTrace.push(this.getSelectedWeights());
                this.history.predictions.push(gridPointsForViz ? this.predict(gridPointsForViz) : []);
            }
            onEpochEnd?.(epoch, epochLoss, ((epoch - startEpoch + 1) / (config.numEpochs - startEpoch)) * 100);

            if (!Number.isFinite(epochLoss)) {
                this.history.diverged = true;
                break;
            }
            // Give the browser a moment to draw and to answer clicks
            await new Promise(resolve => setTimeout(resolve, 0));
        }
        return this.getHistory();
    }

    /**
     * Train the network for one epoch, with the samples in a new random order
     * @param X Input features
     * @param Y Target values
     * @param batchSize Samples used for each update of the weights
     * @returns Object with epoch loss and gradient norm, both averaged over the batches
     */
    trainEpoch(X: number[][], Y: number[][], batchSize: number): { epochLoss: number, epochGradientNorm: number } {
        if (X.length === 0 || X.length !== Y.length) throw new RangeError('The inputs and the targets need the same number of samples, at least one.');
        if (!Number.isInteger(batchSize) || batchSize < 1) throw new RangeError('The batch size must be a whole number, at least 1.');

        const order = shuffledIndices(X.length);
        let totalLoss = 0;
        let totalGradientNorm = 0;
        let numBatches = 0;

        for (let start = 0; start < order.length; start += batchSize) {
            const batch = order.slice(start, start + batchSize);
            const { loss, gradientNorm } = this.trainBatch(batch.map(i => X[i]), batch.map(i => Y[i]));
            totalLoss += loss;
            totalGradientNorm += gradientNorm;
            numBatches++;
        }
        return { epochLoss: totalLoss / numBatches, epochGradientNorm: totalGradientNorm / numBatches };
    }

    /**
     * Update the weights once, with the average gradient of a batch
     * @param batchX Input samples
     * @param batchY Target samples
     * @returns Loss before the update and norm of the averaged gradient
     */
    trainBatch(batchX: number[][], batchY: number[][]): { loss: number, gradientNorm: number } {
        const { gradients, loss } = this.batchGradients(batchX, batchY);
        this.updateParameters(gradients);
        return { loss, gradientNorm: this.computeGradientNorm(gradients) };
    }

    /**
     * Average gradient of the loss over a batch
     * @param batchX Input samples
     * @param batchY Target samples
     * @returns Loss and one gradient object for each layer
     */
    batchGradients(batchX: number[][], batchY: number[][]): { loss: number, gradients: Gradients[] } {
        const predictions: number[][] = [];
        let gradients: Gradients[] = [];

        for (let i = 0; i < batchX.length; i++) {
            const { output, layerGradients } = this.backward(batchX[i], batchY[i]);
            predictions.push(output);
            if (i === 0) gradients = layerGradients;
            else accumulate(gradients, layerGradients);
        }
        for (const { dWeights, dBias } of gradients) {
            for (const row of dWeights) for (let c = 0; c < row.length; c++) row[c] /= batchX.length;
            for (let k = 0; k < dBias.length; k++) dBias[k] /= batchX.length;
        }
        return { loss: this.computeCost(predictions, batchY), gradients };
    }

    /**
     * Get selected weights for visualization
     * @returns Array of selected weights
     */
    private getSelectedWeights(): number[] {
        const selectedWeights: number[] = [];
        for (const layer of this.layers) {
            selectedWeights.push(...layer.weights[0].slice(0, 5));
        }
        return selectedWeights;
    }

    /**
     * Set the loss function
     * @param lossName Name or instance of loss function
     */
    setLoss(lossName: string | Loss): void {
        if (typeof lossName === 'string') {
            this.loss = getLoss(lossName);
        } else {
            this.loss = lossName;
        }
    }

    /**
     * Get the loss function
     * @returns Current loss function
     */
    getLoss(): Loss {
        return this.loss;
    }
}

/**
 * Positions from 0 to n - 1 in a random order
 */
function shuffledIndices(n: number): number[] {
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
}

/**
 * Add the gradients of one more sample
 */
function accumulate(total: Gradients[], sample: Gradients[]): void {
    for (let l = 0; l < total.length; l++) {
        const { dWeights, dBias } = total[l];
        for (let r = 0; r < dWeights.length; r++) {
            for (let c = 0; c < dWeights[r].length; c++) dWeights[r][c] += sample[l].dWeights[r][c];
            dBias[r] += sample[l].dBias[r];
        }
    }
}
