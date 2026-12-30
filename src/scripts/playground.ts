/** The playground on the page. The worker trains, lib/playground/view.ts draws the surface, and this file joins them to the controls */
import { colorOf, toneOfNeuron, toneOfSurface } from '~/lib/playground/colors';
import type { FromWorker, Status, ToWorker } from '~/lib/playground/messages';
import { GRID, GRID_POINTS, type Neuron } from '~/lib/playground/session';
import { ACTIVATIONS, DEFAULTS, LIMITS, STARTS, SURFACES, runKey, type LayerSettings, type Settings } from '~/lib/playground/settings';
import type { SurfaceView } from '~/lib/playground/view';
import { drawCurve } from './playground-curve';
import { calm } from './preferences';

const root = document.querySelector<HTMLElement>('#nn')!;
const $ = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
const form = $<HTMLFormElement>('.setup');
const graph = $('.graph');
const layerList = $('.layers');
const stage = $('.stage');
const canvas = $<HTMLCanvasElement>('.stage canvas');
const buttons = {
  train: $<HTMLButtonElement>('[data-do="train"]'),
  one: $<HTMLButtonElement>('[data-do="one"]'),
  reset: $<HTMLButtonElement>('[data-do="reset"]'),
  switch: $<HTMLButtonElement>('[data-do="switch"]'),
  whole: $<HTMLButtonElement>('[data-do="whole"]'),
};

const settings: Settings = structuredClone(DEFAULTS);
const worker = new Worker(new URL('../lib/playground/worker.ts', import.meta.url), { type: 'module' });
const tell = (message: ToWorker) => worker.postMessage(message);

let latest: FromWorker | null = null;
let previous: FromWorker['history'] | null = null;
let chosen: Neuron | null = null;
let view: SurfaceView | null = null;

const status = (): Status => latest?.status ?? 'ready';
/** the settings are not the ones of the network on screen */
const changed = () => Boolean(latest) && runKey(settings) !== runKey(latest!.settings);
const same = (a: Neuron | null, b: Neuron | null) => Boolean(a && b && a.layer === b.layer && a.index === b.index);
/**
 * Writes a text only when it is another one. The page is drawn many times each second while the network trains, and Safari
 * loses a click when the text under it is replaced between the press and the release
 */
const write = (element: Element, text: string) => {
  if (element.textContent !== text) element.textContent = text;
};
const nameOf = (list: readonly { id: string; name: string }[], id: string) => list.find((o) => o.id === id)!.name;

/* ---------- setup ---------- */
const READ: Record<string, (v: number) => number> = { learningRate: (v) => 10 ** v, batchSize: (v) => 2 ** v };
const WRITE: Record<string, (v: number) => string> = {
  samples: String,
  noise: (v) => (v ? v.toFixed(2) : 'none'),
  testShare: (v) => `${Math.round(v * 100)}%`,
  learningRate: (v) => (v < 0.001 ? v.toFixed(5) : v < 0.01 ? v.toFixed(4) : v.toFixed(3)),
  batchSize: String,
  passes: String,
};
type RangeName = 'samples' | 'noise' | 'testShare' | 'learningRate' | 'batchSize' | 'passes';

const options = (list: readonly { id: string; name: string }[], value: string) => list.map((o) => `<option value="${o.id}"${o.id === value ? ' selected' : ''}>${o.name}</option>`).join('');

const writeLayers = () => {
  layerList.innerHTML = settings.layers
    .map(
      (l, i) => `<li>
        <b>Layer ${i + 1}</b>
        <div class="stepper"><button type="button" data-step="-1" data-layer="${i}" aria-label="One neuron less in layer ${i + 1}"${l.neurons <= LIMITS.neurons.min ? ' disabled' : ''}>−</button><output aria-label="Neurons in layer ${i + 1}">${l.neurons}</output><button type="button" data-step="1" data-layer="${i}" aria-label="One neuron more in layer ${i + 1}"${l.neurons >= LIMITS.neurons.max ? ' disabled' : ''}>+</button></div>
        <label class="choice"><span>Activation</span><select data-layer="${i}" data-field="activation">${options(ACTIVATIONS, l.activation)}</select></label>
        <label class="choice"><span>First weights</span><select data-layer="${i}" data-field="start">${options(STARTS, l.start)}</select></label>
      </li>`,
    )
    .join('');
  $<HTMLButtonElement>('[data-layers="1"]').disabled = settings.layers.length >= LIMITS.layers.max;
  $<HTMLButtonElement>('[data-layers="-1"]').disabled = settings.layers.length <= LIMITS.layers.min;
};

const writeValues = () => {
  for (const output of root.querySelectorAll<HTMLOutputElement>('[data-value]')) {
    const name = output.dataset.value as RangeName;
    output.textContent = WRITE[name](settings[name]);
  }
  $('[data-summary="examples"]').textContent = `${nameOf(SURFACES, settings.surface)}, ${settings.samples}`;
  $('[data-summary="network"]').textContent = `${settings.layers.map((l) => l.neurons).join(' and ')} neurons`;
  $('[data-summary="training"]').textContent = `${form.optimizer.selectedOptions[0].textContent}, ${settings.passes} passes`;
};

let timer = 0;
/** a new setting only touches the network while there is nothing to lose. After that it waits for the next run */
const applySettings = () => {
  writeValues();
  clearTimeout(timer);
  if (latest && latest.picture.pass === 0 && status() === 'ready' && changed()) timer = window.setTimeout(() => reset(), 120);
  writeActions();
};

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', (e) => {
  const field = e.target as HTMLInputElement | HTMLSelectElement;
  if (field.dataset.field) {
    settings.layers[Number(field.dataset.layer)][field.dataset.field as 'activation' | 'start'] = field.value;
  } else if (field.name === 'surface' || field.name === 'optimizer') {
    settings[field.name] = field.value;
  } else {
    const name = field.name as RangeName;
    settings[name] = (READ[name] ?? ((v: number) => v))(Number(field.value));
  }
  applySettings();
});
form.addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button');
  if (!button) return;
  if (button.dataset.layers) {
    if (button.dataset.layers === '1') settings.layers.push({ ...(settings.layers.at(-1) as LayerSettings) });
    else settings.layers.pop();
    writeLayers();
  } else if (button.dataset.step) {
    const layer = Number(button.dataset.layer);
    settings.layers[layer].neurons += Number(button.dataset.step);
    writeLayers();
    const again = layerList.querySelectorAll<HTMLButtonElement>(`[data-layer="${layer}"][data-step]`);
    const next = [...again].find((b) => b.dataset.step === button.dataset.step && !b.disabled) ?? [...again].find((b) => !b.disabled);
    next?.focus({ preventScroll: true });
  }
  applySettings();
});

/* ---------- actions ---------- */
const keepForComparison = () => {
  if (latest && latest.history.test.length > 1) previous = latest.history;
};
const reset = () => {
  clearTimeout(timer);
  keepForComparison();
  chosen = null;
  tell({ type: 'reset', settings: structuredClone(settings) });
};
const canContinue = () => !changed() && Boolean(latest) && latest!.picture.pass > 0 && status() !== 'diverged' && settings.passes > latest!.picture.pass;
const run = (onePass = false) => {
  // a setting changed just before is already part of this run
  clearTimeout(timer);
  const fresh = !canContinue() && !(latest?.picture.pass === 0 && !changed());
  if (fresh) {
    keepForComparison();
    chosen = null;
  }
  tell({ type: 'train', settings: structuredClone(settings), fresh, onePass });
};
const choose = (neuron: Neuron | null) => {
  chosen = same(neuron, chosen) ? null : neuron;
  tell({ type: 'choose', neuron: chosen });
  draw();
};
const isOff = (neuron: Neuron) => Boolean(latest?.picture.off.some((n) => same(n, neuron)));

root.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLButtonElement>('button');
  if (!button) return;
  if (button.dataset.neuron) {
    const [layer, index] = button.dataset.neuron.split(',').map(Number);
    return choose({ layer, index });
  }
  switch (button.dataset.do) {
    case 'train':
      if (status() === 'training') tell({ type: 'pause' });
      else run();
      break;
    case 'one':
      run(true);
      break;
    case 'reset':
      reset();
      break;
    case 'switch':
      if (chosen) tell({ type: 'switch', neuron: chosen, on: isOff(chosen) });
      break;
    case 'whole':
      choose(null);
      break;
  }
});

const writeActions = () => {
  const training = status() === 'training';
  const pass = latest?.picture.pass ?? 0;
  write(buttons.train, training ? 'Pause' : canContinue() ? 'Continue' : 'Train');
  buttons.one.disabled = training;
  buttons.reset.disabled = !training && pass === 0;
  write($('.pass b'), String(pass));
  write($('.pass span'), String(training || !canContinue() ? (latest?.settings.passes ?? settings.passes) : settings.passes));
  const note = changed() && pass > 0 ? 'The new settings will be used in the next run. What you see is still the last one.' : '';
  write($('.run-note'), note);
};

/* ---------- the network ---------- */
let shape = '';
const buildGraph = () => {
  const { layers } = latest!.settings;
  const key = layers.map((l) => l.neurons).join();
  if (key === shape) return;
  shape = key;
  const square = `<canvas width="${GRID}" height="${GRID}"></canvas>`;
  const column = (label: string, inside: string) => `<div class="layer"><small>${label}</small><div>${inside}</div></div>`;
  graph.innerHTML = [
    '<canvas class="wires"></canvas>',
    column('Inputs', `<div class="neuron" data-input="0">${square}</div><div class="neuron" data-input="1">${square}</div>`),
    ...layers.map((l, i) => column(`Layer ${i + 1}`, Array.from({ length: l.neurons }, (_, n) => `<button type="button" class="neuron" data-neuron="${i},${n}" aria-pressed="false" aria-label="Layer ${i + 1}, neuron ${n + 1}">${square}</button>`).join(''))),
    column('Answer', `<div class="neuron answer">${square}</div>`),
  ].join('');
};

const paintSquare = (element: Element, tone: (k: number) => number) => {
  const context = element.querySelector('canvas')!.getContext('2d')!;
  const image = context.createImageData(GRID, GRID);
  for (let i = 0; i < GRID; i++)
    for (let j = 0; j < GRID; j++) {
      const [r, g, b] = colorOf(tone((GRID - 1 - i) * GRID + j));
      image.data.set([r, g, b, 255], (i * GRID + j) * 4);
    }
  context.putImageData(image, 0, 0);
};

const paintWires = () => {
  const wires = graph.querySelector<HTMLCanvasElement>('.wires');
  if (!wires || !latest || !wires.clientWidth) return;
  const density = Math.min(2, devicePixelRatio || 1);
  wires.width = Math.round(wires.clientWidth * density);
  wires.height = Math.round(wires.clientHeight * density);
  const c = wires.getContext('2d')!;
  c.scale(density, density);
  const outer = wires.getBoundingClientRect();
  const columns = [...graph.querySelectorAll('.layer')].map((l) =>
    [...l.querySelectorAll('.neuron')].map((n) => {
      const r = n.getBoundingClientRect();
      return { left: r.left - outer.left, right: r.right - outer.left, y: r.top - outer.top + r.height / 2 };
    }),
  );
  latest.picture.weights.forEach((weights, l) => {
    const largest = Math.max(0.35, ...weights.flat().map(Math.abs));
    weights.forEach((row, to) =>
      row.forEach((weight, from) => {
        const a = columns[l]?.[from];
        const b = columns[l + 1]?.[to];
        const strength = Math.abs(weight) / largest;
        if (!a || !b || strength < 0.04) return;
        const related = !chosen || (l === chosen.layer && to === chosen.index) || (l === chosen.layer + 1 && from === chosen.index);
        const [x1, x2] = [a.right + 1, b.left - 1];
        const middle = (x2 - x1) / 2;
        c.beginPath();
        c.moveTo(x1, a.y);
        c.bezierCurveTo(x1 + middle, a.y, x2 - middle, b.y, x2, b.y);
        c.strokeStyle = weight > 0 ? '#ff9a45' : '#5cb1f2';
        c.globalAlpha = related ? 0.22 + 0.78 * strength : 0.06;
        c.lineWidth = 0.7 + 3.6 * strength;
        c.stroke();
      }),
    );
  });
};

const paintGraph = () => {
  const { picture, settings: used } = latest!;
  for (const n of graph.querySelectorAll<HTMLElement>('.neuron')) {
    if (n.dataset.input) paintSquare(n, (k) => GRID_POINTS[k][Number(n.dataset.input)] / 2 + 0.5);
    else if (!n.dataset.neuron) paintSquare(n, (k) => toneOfSurface(picture.surface[k]));
    else {
      const [layer, index] = n.dataset.neuron.split(',').map(Number);
      const values = picture.neurons[layer][index];
      paintSquare(n, (k) => toneOfNeuron(values[k], used.layers[layer].activation));
      n.classList.toggle('is-off', isOff({ layer, index }));
      n.setAttribute('aria-pressed', String(same(chosen, { layer, index })));
    }
  }
  paintWires();
};

/* ---------- results ---------- */
const two = (fit: number) => (fit < 0 ? 'below 0' : fit.toFixed(2));
const explain = () => {
  const { picture } = latest!;
  if (chosen) {
    const name = `Layer ${chosen.layer + 1}, neuron ${chosen.index + 1}`;
    if (isOff(chosen)) return `${name} is off. If you keep training, the others try to cover for it.`;
    if (picture.without) return `${name}. On the examples kept apart, the fit is ${two(picture.test.fit)} with it and ${two(picture.without.fit)} without it.`;
    return name;
  }
  const { train, test, pass } = picture;
  if (status() === 'diverged') return 'The steps were too large and the values ran away. Lower the learning rate and train again.';
  if (pass === 0) return 'The dots are the examples and the sheet is what the network answers before it learns anything. The white dots are the ones kept apart.';
  if (status() !== 'finished') return 'The dots are the examples and the sheet is what the network believes so far.';
  if (test.error > train.error * 2.5 && train.fit > 0.8) return 'It does much better on the examples it trained on than on the others. More examples or a smaller network usually help.';
  if (test.fit > 0.95) return 'It has learned the shape. Try another surface or a smaller network.';
  if (test.fit < 0.5) return 'It has learned little so far. Try a larger learning rate, another optimizer or one more layer.';
  return 'It has the general shape. More passes or one more layer would bring it closer.';
};

const writeResults = () => {
  const { picture } = latest!;
  for (const cell of root.querySelectorAll<HTMLElement>('[data-score]')) {
    const [set, field] = cell.dataset.score!.split('.') as ['train' | 'test', 'error' | 'fit'];
    const value = picture[set][field];
    write(cell, picture.diverged ? 'lost' : field === 'fit' ? two(value) : value.toFixed(value < 0.01 ? 4 : 3));
  }
  write($('.explain'), explain());
  buttons.switch.hidden = buttons.whole.hidden = !chosen;
  if (chosen) write(buttons.switch, isOff(chosen) ? 'Turn it on again' : 'Turn this neuron off');
  drawCurve($('.curve'), latest!.history, previous, latest!.settings.passes);
};

/* ---------- drawing, at most once for each frame of the screen ---------- */
let frame = 0;
const draw = () => {
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    if (!latest) return;
    buildGraph();
    paintGraph();
    writeActions();
    writeResults();
    const values = chosen && latest.picture.neurons[chosen.layer]?.[chosen.index];
    if (values) view?.show({ values, activation: latest.settings.layers[chosen!.layer].activation });
    else view?.show({ values: latest.picture.surface });
    // last, so it always agrees with the numbers on screen
    root.dataset.status = latest.status;
  });
};

worker.addEventListener('message', ({ data }: MessageEvent<FromWorker>) => {
  latest = { ...data, examples: data.examples ?? latest?.examples };
  if (data.examples) view?.setExamples(data.examples);
  draw();
});
worker.addEventListener('error', () => {
  $('.explain').textContent = 'The training could not start in this browser.';
});

/* ---------- 3D view ---------- */
const hint = $('.hint');
const touch = matchMedia('(hover: none)').matches;
const hold = (held: boolean) => {
  view?.setHeld(held);
  stage.classList.toggle('is-held', held);
  hint.textContent = touch ? (held ? 'Touch outside to scroll the page again' : 'Touch to turn and zoom') : 'Click to zoom with the wheel';
};

const startView = async () => {
  try {
    const { SurfaceView } = await import('~/lib/playground/view');
    view = new SurfaceView(canvas, () => calm.matches);
  } catch {
    stage.classList.add('is-missing');
    hint.textContent = 'This browser could not open the 3D view. The squares of the network still show what it learns.';
    return;
  }
  new ResizeObserver(() => view!.resize(canvas.clientWidth, canvas.clientHeight)).observe(canvas);
  new IntersectionObserver((entries) => view!.setVisible(entries[entries.length - 1].isIntersecting)).observe(canvas);
  hold(false);
  if (latest?.examples) view.setExamples(latest.examples);
  draw();
  Object.assign(root, { view });
};

canvas.addEventListener('pointerdown', () => hold(true));
stage.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !e.buttons && hold(false));
document.addEventListener('pointerdown', (e) => {
  if (!stage.contains(e.target as Node)) hold(false);
});
stage.addEventListener('click', (e) => {
  const action = (e.target as Element).closest<HTMLElement>('[data-view]')?.dataset.view;
  if (action === 'in') view?.zoom(0.8);
  if (action === 'out') view?.zoom(1.25);
  if (action === 'top') view?.fromAbove();
  if (action === 'reset') view?.reset();
});
canvas.addEventListener('keydown', (e) => {
  const keys: Record<string, () => void> = {
    ArrowLeft: () => view?.turn(-0.15, 0),
    ArrowRight: () => view?.turn(0.15, 0),
    ArrowUp: () => view?.turn(0, 0.15),
    ArrowDown: () => view?.turn(0, -0.15),
    '+': () => view?.zoom(0.85),
    '=': () => view?.zoom(0.85),
    '-': () => view?.zoom(1.18),
  };
  if (!keys[e.key] || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  keys[e.key]();
});

/* ---------- start ---------- */
if (matchMedia('(max-width: 700px)').matches) for (const group of form.querySelectorAll('details')) group.open = false;
form.reset();
writeLayers();
writeValues();
new ResizeObserver(() => {
  paintWires();
  if (latest) drawCurve($('.curve'), latest.history, previous, latest.settings.passes);
}).observe(root);
tell({ type: 'reset', settings: structuredClone(settings) });
void startView();
