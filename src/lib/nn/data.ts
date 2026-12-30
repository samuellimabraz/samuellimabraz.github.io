export interface GeneratedData {
    /** Input features matrix where each row is a sample and each column a feature */
    X: number[][];

    /** Output values matrix where each row corresponds to a sample */
    Y: number[][];
}

/** StandardScaler for data normalization. Normalizes data to have zero mean and unit variance */
export class StandardScaler {
    private xMean: number[] = [];
    private xStd: number[] = [];
    private yMean: number[] = [];
    private yStd: number[] = [];
    private isXFit: boolean = false;
    private isYFit: boolean = false;

    /** Fit scaler to both input and output data */
    fit(X: number[][], Y?: number[][]): void {
        this.fitX(X);
        if (Y) {
            this.fitY(Y);
        }
    }

    fitX(X: number[][]): void {
        if (X.length === 0) return;

        const dims = X[0].length;
        this.xMean = Array(dims).fill(0);
        this.xStd = Array(dims).fill(0);

        for (const x of X) {
            for (let i = 0; i < dims; i++) {
                this.xMean[i] += x[i];
            }
        }

        for (let i = 0; i < dims; i++) {
            this.xMean[i] /= X.length;
        }

        for (const x of X) {
            for (let i = 0; i < dims; i++) {
                this.xStd[i] += Math.pow(x[i] - this.xMean[i], 2);
            }
        }

        for (let i = 0; i < dims; i++) {
            this.xStd[i] = Math.sqrt(this.xStd[i] / X.length)
            if (this.xStd[i] === 0) {
                this.xStd[i] = 1;
            }
        }

        this.isXFit = true;
    }

    fitY(Y: number[][]): void {
        if (Y.length === 0) return;

        const dims = Y[0].length;
        this.yMean = Array(dims).fill(0);
        this.yStd = Array(dims).fill(0);

        for (const y of Y) {
            for (let i = 0; i < dims; i++) {
                this.yMean[i] += y[i];
            }
        }

        for (let i = 0; i < dims; i++) {
            this.yMean[i] /= Y.length;
        }

        for (const y of Y) {
            for (let i = 0; i < dims; i++) {
                this.yStd[i] += Math.pow(y[i] - this.yMean[i], 2);
            }
        }

        for (let i = 0; i < dims; i++) {
            this.yStd[i] = Math.sqrt(this.yStd[i] / Y.length);
            if (this.yStd[i] === 0) {
                this.yStd[i] = 1;
            }
        }

        this.isYFit = true;
    }

    transformX(X: number[][]): number[][] {
        if (!this.isXFit) {
            throw new Error('Scaler not fit for X. Call fitX first.');
        }

        return X.map(x => {
            return x.map((val, i) => (val - this.xMean[i]) / this.xStd[i]);
        });
    }

    transformY(Y: number[][]): number[][] {
        if (!this.isYFit) {
            throw new Error('Scaler not fit for Y. Call fitY first.');
        }

        return Y.map(y => {
            return y.map((val, i) => (val - this.yMean[i]) / this.yStd[i]);
        });
    }

    /** Inverse transform input features (denormalize) */
    inverseTransformX(X: number[][]): number[][] {
        if (!this.isXFit) {
            throw new Error('Scaler not fit for X. Call fitX first.');
        }

        return X.map(x => {
            return x.map((val, i) => val * this.xStd[i] + this.xMean[i]);
        });
    }

    /** Inverse transform output values (denormalize) */
    inverseTransformY(Y: number[][]): number[][] {
        if (!this.isYFit) {
            throw new Error('Scaler not fit for Y. Call fitY first.');
        }

        return Y.map(y => {
            return y.map((val, i) => val * this.yStd[i] + this.yMean[i]);
        });
    }

    /** Get scaling parameters for later reuse */
    getParams(): { xMean: number[], xStd: number[], yMean: number[], yStd: number[] } {
        return {
            xMean: [...this.xMean],
            xStd: [...this.xStd],
            yMean: [...this.yMean],
            yStd: [...this.yStd]
        };
    }

    reset(): void {
        this.xMean = [];
        this.xStd = [];
        this.yMean = [];
        this.yStd = [];
        this.isXFit = false;
        this.isYFit = false;
    }
}

/** Saddle function: f(x, y) = x^2 - y^2 */
export function saddleFunction(x: number, y: number): number {
    return x * x - y * y;
}

/** Rosenbrock function: f(x, y) = (1 - x)^2 + 100 * (y - x^2)^2. Classic optimization test function with a narrow curved valley */
export function rosenbrockFunction(x: number, y: number): number {
    return Math.pow(1 - x, 2) + 100 * Math.pow(y - x * x, 2);
}

/** Sine function: f(x, y) = sin(x) * cos(y) */
export function sineFunction(x: number, y: number): number {
    return Math.sin(x) * Math.cos(y);
}

/** Circle function: f(x, y) = x^2 + y^2 */
export function circleFunction(x: number, y: number): number {
    return x * x + y * y;
}

export function getFunctionByName(name: string): (x: number, y: number) => number {
    switch (name.toLowerCase()) {
        case 'saddle':
            return saddleFunction;
        case 'rosenbrock':
            return rosenbrockFunction;
        case 'sine':
            return sineFunction;
        case 'circle':
            return circleFunction;
        default:
            return sineFunction;
    }
}

/**
 * Generate synthetic data for a 2D function
 * @param xRange Range of x values [min, max]
 * @param yRange Range of y values [min, max]
 */
export function generateData(
    functionName: string,
    samples: number,
    xRange: [number, number] = [-3, 3],
    yRange: [number, number] = [-3, 3],
    noise: number = 0,
): GeneratedData {
    const X: number[][] = [];
    const Y: number[][] = [];

    const func = getFunctionByName(functionName);

    // Generate random points
    for (let i = 0; i < samples; i++) {
        const x = Math.random() * (xRange[1] - xRange[0]) + xRange[0];
        const y = Math.random() * (yRange[1] - yRange[0]) + yRange[0];

        let z = func(x, y);
        if (noise > 0) {
            // Add Gaussian noise
            z += noise * (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
        }

        X.push([x, y]);
        Y.push([z]);
    }

    return { X, Y };
}

/** Split dataset into training and testing sets */
export function splitTrainTest(
    data: GeneratedData,
    testRatio: number = 0.2
): { trainData: GeneratedData, testData: GeneratedData } {
    const numSamples = data.X.length;
    const numTest = Math.floor(numSamples * testRatio);
    const numTrain = numSamples - numTest;

    const X = [...data.X];
    const Y = [...data.Y];

    // Shuffle the data
    for (let i = X.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [X[i], X[j]] = [X[j], X[i]];
        [Y[i], Y[j]] = [Y[j], Y[i]];
    }

    return {
        trainData: {
            X: X.slice(0, numTrain),
            Y: Y.slice(0, numTrain)
        },
        testData: {
            X: X.slice(numTrain),
            Y: Y.slice(numTrain)
        }
    };
}
