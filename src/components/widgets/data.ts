/** Numbers shown by the interactive pieces. All of them were published with the project they belong to */

/** boxes of the public signature model for the page src/media/photos/signature-seven, 1200 by 800 pixels */
export const SIGNATURES: [left: number, top: number, right: number, bottom: number, certainty: number][] = [
  [85, 100, 427, 225, 0.82],
  [475, 59, 1161, 172, 0.75],
  [124, 258, 557, 442, 0.77],
  [597, 251, 1040, 334, 0.68],
  [525, 416, 983, 572, 0.8],
  [139, 520, 470, 630, 0.78],
  [597, 644, 1099, 740, 0.81],
];
export const SIGNATURE_PAGE = { w: 1200, h: 800 };

/** regions of the report page src/media/photos/layout-page, 1296 by 720 pixels, in reading order */
export const REGIONS: [kind: string, x: number, y: number, w: number, h: number][] = [
  ['Page Number', 1232, 18, 19, 17], ['Title', 46, 71, 295, 23], ['Text Block', 43, 117, 572, 24], ['Title', 44, 163, 231, 16],
  ['Text Block', 43, 189, 274, 94], ['Caption', 45, 294, 240, 30], ['Picture', 45, 336, 274, 347], ['Text Block', 350, 188, 271, 83],
  ['Text Block', 351, 280, 272, 21], ['List Item', 352, 308, 263, 57], ['List Item', 352, 373, 265, 22], ['Text Block', 352, 404, 275, 58],
  ['Title', 351, 486, 241, 27], ['Legend', 352, 517, 115, 13], ['Picture', 352, 546, 260, 100], ['Caption', 392, 657, 207, 29],
  ['Title', 667, 72, 144, 17], ['Text Block', 666, 117, 276, 70], ['Text Block', 666, 196, 265, 36], ['Text Block', 667, 239, 266, 71],
  ['Caption', 667, 316, 272, 36], ['Picture', 668, 354, 275, 329], ['Title', 976, 72, 135, 15], ['Text Block', 974, 118, 261, 34],
  ['Text Block', 974, 160, 268, 179], ['Text Block', 974, 348, 274, 131], ['Footnote', 977, 659, 273, 26],
];
export const REGION_PAGE = { w: 1296, h: 720 };
export const REGION_COLORS = [
  { color: '#a24603', name: 'Titles', kinds: ['Title'] },
  { color: '#2c6a9c', name: 'Text', kinds: ['Text Block', 'List Item', 'Footnote', 'Page Number'] },
  { color: '#2f7d4b', name: 'Pictures and charts', kinds: ['Picture'] },
  { color: '#8a4fa0', name: 'Captions and legends', kinds: ['Caption', 'Legend'] },
];

/** percent of pages with the exact reading order, from the dataset ChunkrAI/chunkr-reading-order-bench-oss */
export const READING_ORDER: [name: string, percent: number][] = [
  ['Chunkr', 88.1], ['GPT-5', 74.8], ['Gemini 2.5 Pro', 72.4], ['Grok 4 Fast', 68.8], ['Pairwise XGBoost', 67.7], ['Pairwise LightGBM', 67.4],
  ['Claude Sonnet 4.5', 53.8], ['XY-Cut', 51.7], ['Top to bottom, left to right', 50.3], ['Qwen3-VL 235B', 49.1], ['GLM-4.5V', 46.8], ['LayoutLMv3 Base', 9.4],
];

/** rows are the real digit, columns the answer of the board */
export const DIGITS = [
  [38, 0, 0, 1, 0, 0, 0, 0, 0, 0],
  [0, 65, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 47, 2, 1, 0, 0, 3, 1, 0],
  [0, 0, 0, 37, 0, 4, 0, 3, 0, 0],
  [0, 0, 0, 0, 46, 0, 3, 0, 0, 4],
  [1, 0, 0, 1, 0, 42, 2, 1, 1, 0],
  [1, 0, 1, 0, 1, 3, 36, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 44, 0, 3],
  [0, 0, 0, 0, 2, 3, 0, 2, 30, 1],
  [0, 0, 0, 0, 0, 3, 0, 2, 0, 45],
];

export const PEFT_METHODS = ['Full training', 'LoRA', 'QLoRA', 'IA3'];
export const PEFT_SCORES: [score: string, values: number[]][] = [
  ['ROUGE-1', [0.402, 0.403, 0.418, 0.425]],
  ['ROUGE-2', [0.177, 0.181, 0.196, 0.211]],
  ['ROUGE-L', [0.333, 0.334, 0.349, 0.359]],
];
