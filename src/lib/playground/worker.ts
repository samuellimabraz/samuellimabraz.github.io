/** trains the network away from the page, so scrolling and drawing never wait for it */
import type { FromWorker, Status, ToWorker } from './messages';
import { Session, type Neuron } from './session';
import type { Settings } from './settings';

const scope = self as unknown as { postMessage(message: FromWorker, transfer: Transferable[]): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
/** milliseconds of training before the page gets news */
const TURN = 45;

let session: Session | null = null;
let status: Status = 'ready';
let chosen: Neuron | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const send = (withExamples = false) => {
  if (!session) return;
  const picture = session.picture(chosen);
  const message: FromWorker = { settings: session.settings, status, picture, history: session.history };
  if (withExamples) message.examples = session.examples();
  scope.postMessage(message, [picture.surface.buffer, ...picture.neurons.flat().map((n) => n.buffer)] as Transferable[]);
};

const start = (settings: Settings) => {
  session = new Session(settings, session ?? undefined);
  chosen = null;
  status = 'ready';
};

const work = () => {
  timer = undefined;
  if (!session || status !== 'training') return;
  const until = performance.now() + TURN;
  do session.step();
  while (!session.finished && performance.now() < until);
  if (session.diverged) status = 'diverged';
  else if (session.finished) status = 'finished';
  send();
  if (status === 'training') timer = setTimeout(work, 0);
};

scope.onmessage = ({ data }) => {
  switch (data.type) {
    case 'reset':
      clearTimeout(timer);
      start(data.settings);
      send(true);
      break;
    case 'train':
      clearTimeout(timer);
      if (data.fresh || !session) {
        start(data.settings);
        send(true);
      } else {
        session.settings.passes = data.settings.passes;
      }
      if (data.onePass) {
        session!.step();
        status = session!.diverged ? 'diverged' : session!.finished ? 'finished' : 'paused';
        send();
      } else {
        status = 'training';
        timer = setTimeout(work, 0);
      }
      break;
    case 'pause':
      clearTimeout(timer);
      if (status === 'training') status = 'paused';
      send();
      break;
    case 'choose':
      chosen = data.neuron;
      if (status !== 'training') send();
      break;
    case 'switch':
      session?.setNeuron(data.neuron, data.on);
      if (status !== 'training') send();
      break;
  }
};
