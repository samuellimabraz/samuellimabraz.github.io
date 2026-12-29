/**
 * Diagrams made of boxes and arrows. "columns" goes from left to right and from top to bottom, "arrows" joins boxes by id,
 * and the third value "back" draws an arrow that returns below the boxes.
 */
export type Tone = 'plain' | 'mine' | 'input' | 'output';

export interface Box {
  id: string;
  title: string;
  text?: string;
  tone?: Tone;
}
/** several boxes inside a frame with a name */
export interface Group {
  id: string;
  group: string;
  boxes: Omit<Box, 'id'>[];
}
export interface FlowData {
  columns: (Box | Group)[][];
  arrows: [from: string, to: string, kind?: 'back'][];
  note?: string;
}

export const FLOWS: Record<string, FlowData> = {
  nectar: {
    columns: [
      [{ id: 'mission', group: 'Your mission', boxes: [{ title: 'Mission code' }, { title: 'State machines' }, { title: 'Control window' }] }],
      [
        {
          id: 'sdk',
          group: 'Nectar SDK',
          boxes: [
            { title: 'Navigation', text: 'PID in three frames', tone: 'mine' },
            { title: 'Vision', text: 'lines, markers, colors', tone: 'mine' },
            { title: 'AI models', text: 'boxes, masks, classes', tone: 'mine' },
          ],
        },
      ],
      [
        { id: 'flight', title: 'Flight interface', tone: 'mine' },
        { id: 'camera', title: 'Camera interface', tone: 'mine' },
      ],
      [
        { id: 'drones', group: 'Drones', boxes: [{ title: 'ArduPilot and PX4', text: 'MAVROS, MAVLink or uXRCE DDS' }, { title: 'Bebop and Crazyflie' }] },
        { id: 'cameras', group: 'Cameras', boxes: [{ title: 'RealSense, OAK-D, USB' }] },
      ],
    ],
    arrows: [['mission', 'sdk'], ['sdk', 'flight'], ['sdk', 'camera'], ['flight', 'drones'], ['camera', 'cameras']],
    note: 'Green is what the kit provides. Changing the drone or the camera only changes the last column.',
  },
  pose: {
    columns: [
      [
        { id: 'camera', title: 'Camera', text: 'images', tone: 'input' },
        { id: 'imu', title: 'Motion sensor', text: 'turns and accelerations', tone: 'input' },
      ],
      [{ id: 'estimate', title: 'Position estimate', text: 'tracking camera or visual SLAM' }],
      [{ id: 'rotate', title: 'Rotate the axes', text: 'camera axes to drone axes, aligned with the room', tone: 'mine' }],
      [{ id: 'mavros', title: 'MAVROS', text: 'sends each pose over MAVLink' }],
      [{ id: 'controller', title: 'Flight controller', text: 'joins it with its own sensors', tone: 'output' }],
    ],
    arrows: [['camera', 'estimate'], ['imu', 'estimate'], ['estimate', 'rotate'], ['rotate', 'mavros'], ['mavros', 'controller']],
    note: 'The green step is the bridge.',
  },
  pid: {
    columns: [
      [{ id: 'target', title: 'Target', text: 'for example, the center of the line' }],
      [{ id: 'error', title: 'Error', text: 'target minus measure' }],
      [
        { id: 'p', title: 'P', text: 'the error now', tone: 'mine' },
        { id: 'i', title: 'I', text: 'the error added up', tone: 'mine' },
        { id: 'd', title: 'D', text: 'how fast it changes', tone: 'mine' },
      ],
      [{ id: 'limit', title: 'Add and limit', text: 'the integral waits when the limit is reached', tone: 'mine' }],
      [{ id: 'drone', title: 'Drone', text: 'moves, and the camera measures again', tone: 'output' }],
    ],
    arrows: [['target', 'error'], ['error', 'p'], ['error', 'i'], ['error', 'd'], ['p', 'limit'], ['i', 'limit'], ['d', 'limit'], ['limit', 'drone'], ['drone', 'error', 'back']],
  },
  triton: {
    columns: [
      [{ id: 'raw', title: 'Raw image', text: 'and the thresholds', tone: 'input' }],
      [{ id: 'prepare', title: 'Prepare', text: 'decode, resize to 640, normalize', tone: 'mine' }],
      [{ id: 'model', title: 'Model', text: 'YOLOv8s in ONNX or OpenVINO', tone: 'mine' }],
      [{ id: 'clean', title: 'Clean up', text: 'drop weak and repeated boxes', tone: 'mine' }],
      [{ id: 'out', title: 'Signatures', text: 'boxes and confidence', tone: 'output' }],
    ],
    arrows: [['raw', 'prepare'], ['prepare', 'model'], ['model', 'clean'], ['clean', 'out']],
    note: 'The three green steps run inside the server, so the client only sends a file.',
  },
  educai: {
    columns: [
      [{ id: 'browser', title: 'Browser', text: 'chat, sketch pad, calculator and graphs', tone: 'input' }],
      [{ id: 'api', title: 'FastAPI', text: 'receives text and images', tone: 'mine' }],
      [
        { id: 'ocr', title: 'OlmOCR', text: 'reads the handwriting' },
        { id: 'db', title: 'PostgreSQL', text: 'keeps the conversations' },
      ],
      [{ id: 'llm', title: 'Language model', text: 'solves and explains', tone: 'output' }],
    ],
    arrows: [['browser', 'api'], ['api', 'ocr'], ['api', 'db'], ['ocr', 'llm']],
  },
  window: {
    columns: [
      [
        { id: 'color', title: 'Color image', tone: 'input' },
        { id: 'depth', title: 'Depth image', tone: 'input' },
      ],
      [
        { id: 'detector', title: 'Window detector', text: 'box around the frame', tone: 'mine' },
        { id: 'frame', title: 'Only the frame', text: 'inside the box, without the opening', tone: 'mine' },
      ],
      [
        { id: 'by-width', title: 'Distance by width', text: 'the frame has 60 cm', tone: 'mine' },
        { id: 'by-depth', title: 'Distance by depth', text: 'read on the frame', tone: 'mine' },
      ],
      [{ id: 'one', title: 'One distance', text: 'average, or depth when they differ by 40 cm', tone: 'mine' }],
      [{ id: 'control', title: 'Three controllers', text: 'sideways, height and forward', tone: 'output' }],
    ],
    arrows: [['color', 'detector'], ['detector', 'by-width'], ['depth', 'frame'], ['frame', 'by-depth'], ['by-width', 'one'], ['by-depth', 'one'], ['one', 'control']],
  },
  imav24: {
    columns: [
      [{ id: 'a', title: 'Photograph', text: 'marker 105, the display' }],
      [{ id: 'b', title: 'Cross the gate', text: 'marker 200' }],
      [{ id: 'c', title: 'Land', text: 'marker 301, raised platform' }],
      [{ id: 'd', title: 'Deliver', text: 'markers 302, 400 and 405' }],
      [{ id: 'e', title: 'Return', text: 'marker 100 and blue tape' }],
    ],
    arrows: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']],
    note: 'Inside every box runs the same routine. The drone goes to the area, searches until it sees the marker five times in a row, centers on it and then acts.',
  },
};
