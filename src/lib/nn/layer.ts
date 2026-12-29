import type { ActivationFn } from './activation';
import { type WeightInitializer, getInitializer, getInitializerForActivation } from './initializers';
import type { Gradients } from './optimizers';

/**
 * Represents a fully connected layer in a neural network
 * Performs the core transformation: output = activation(weights * input + bias)
 */
export class Layer {
    private inputDim: number;
    private outputDim: number;
    private activation: ActivationFn;
    private useBias: boolean;
    private initializer: WeightInitializer;

    public weights: number[][];
    public bias: number[];

    /** Neurons that are turned off. They answer 0 and do not learn */
    private disabled = new Set<number>();

    // Cache for backpropagation
    private cache: {
        input?: number[];
        z?: number[];
    };

    /**
     * Creates a fully connected neural network layer
     * @param inputDim Number of input features
     * @param outputDim Number of output features (neurons)
     * @param activation Activation function to use
     * @param useBias Whether to use bias terms (default: true)
     * @param initializer Weight initializer strategy or name
     */
    constructor(
        inputDim: number,
        outputDim: number,
        activation: ActivationFn,
        useBias: boolean = true,
        initializer?: WeightInitializer | string,
    ) {
        this.inputDim = inputDim;
        this.outputDim = outputDim;
        this.activation = activation;
        this.useBias = useBias;
        this.cache = {};

        if (initializer) {
            if (typeof initializer === 'string') {
                this.initializer = getInitializer(initializer);
            } else {
                this.initializer = initializer;
            }
        } else {
            this.initializer = getInitializerForActivation(activation.name);
        }

        this.weights = this.initializer.initialize(inputDim, outputDim);
        this.bias = Array(outputDim).fill(0);
    }

    /**
     * Forward pass through the layer
     * Computes output = activation(weights * input + bias)
     * @param input Input vector
     * @returns Output after applying weights, bias and activation
     */
    forward(input: number[]): number[] {
        // (z = Wx + b)
        const z: number[] = Array(this.outputDim).fill(0);

        for (let i = 0; i < this.outputDim; i++) {
            const row = this.weights[i];
            let sum = this.useBias ? this.bias[i] : 0;
            for (let j = 0; j < this.inputDim; j++) {
                sum += row[j] * input[j];
            }
            z[i] = sum;
        }

        // Store input and z values for backpropagation
        this.cache.input = input;
        this.cache.z = z;

        const output = this.activation.activate(z);
        for (const i of this.disabled) output[i] = 0;

        return output;
    }

    /**
     * Backward pass through the layer
     * Computes gradients for backpropagation
     * @param dOutput Gradient of the loss with respect to the layer's output
     * @returns Object containing input gradients and weight/bias gradients
     */
    backward(dOutput: number[]): { dInput: number[], gradients: Gradients } {
        const { input, z } = this.cache;
        if (!input || !z) throw new Error('Call forward before backward');

        const derivative = this.activation.derivative(z);
        const dZ = dOutput.map((dOut, i) => this.disabled.has(i) ? 0 : dOut * derivative[i]);

        // Calculate gradients
        const dWeights: number[][] = Array(this.outputDim).fill(0).map(() => Array(this.inputDim).fill(0));

        for (let i = 0; i < this.outputDim; i++) {
            for (let j = 0; j < this.inputDim; j++) {
                dWeights[i][j] = dZ[i] * input[j];
            }
        }

        const dBias = this.useBias ? [...dZ] : Array(this.outputDim).fill(0);

        // Calculate dInput (for previous layer)
        const dInput: number[] = Array(this.inputDim).fill(0);

        for (let j = 0; j < this.inputDim; j++) {
            for (let i = 0; i < this.outputDim; i++) {
                dInput[j] += this.weights[i][j] * dZ[i];
            }
        }

        return {
            dInput,
            gradients: {
                dWeights,
                dBias
            }
        };
    }

    /**
     * Turn a neuron off, or on again. It keeps its weights
     * @param index Position of the neuron in the layer
     * @param enabled Whether the neuron takes part in the answer
     */
    setNeuronEnabled(index: number, enabled: boolean): void {
        if (enabled) this.disabled.delete(index);
        else this.disabled.add(index);
    }

    /**
     * Whether a neuron takes part in the answer
     * @param index Position of the neuron in the layer
     */
    isNeuronEnabled(index: number): boolean {
        return !this.disabled.has(index);
    }

    /**
     * Get a copy of the layer's parameters
     * @returns Deep copy of weights and bias
     */
    getParameters(): { weights: number[][], bias: number[] } {
        return {
            weights: this.weights.map(row => [...row]),
            bias: [...this.bias]
        };
    }

    /**
     * Set the layer's parameters
     * @param parameters Object containing weights and bias arrays
     */
    setParameters(parameters: { weights: number[][], bias: number[] }): void {
        this.weights = parameters.weights.map(row => [...row]);
        this.bias = [...parameters.bias];
    }

    /**
     * Reinitialize weights with a specified or current initializer
     * @param initializer Optional new weight initializer to use
     */
    reinitializeWeights(initializer?: WeightInitializer | string): void {
        if (initializer) {
            if (typeof initializer === 'string') {
                this.initializer = getInitializer(initializer);
            } else {
                this.initializer = initializer;
            }
        }

        this.weights = this.initializer.initialize(this.inputDim, this.outputDim);
        this.bias = Array(this.outputDim).fill(0);
    }
} 
