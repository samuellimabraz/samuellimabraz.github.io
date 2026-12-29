/** Drawings with numbered steps beside them. "svg" is written by hand, in the units of "box" */
export interface DrawingData {
  box: string;
  label: string;
  svg: string;
  steps: [title: string, text: string][];
  note?: string;
}

const INK = '#16211b';
const BROWN = '#6f4326';
const ORANGE = '#e2711a';
const GREEN = '#1b3d2a';
const BLUE = '#2c6a9c';
const RED = '#c0392b';
const YELLOW = '#e8b21c';

const number = (x: number, y: number, n: number) => `<circle cx="${x}" cy="${y}" r="13" fill="${GREEN}"/><text class="number" x="${x}" y="${y + 5}" text-anchor="middle">${n}</text>`;
const tip = (x: number, y: number, turn: number, color = BROWN) => `<path d="M0 0L-11 -5.5V5.5Z" fill="${color}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
const droneFromSide = (x: number, y: number, scale = 1, opacity = 1) =>
  `<g transform="translate(${x} ${y}) scale(${scale})" opacity="${opacity}"><path d="M-30 -7H30M-30 -7V-13M30 -7V-13" stroke="${INK}" stroke-width="3" fill="none"/><path d="M-44 -14H-16M16 -14H44" stroke="${INK}" stroke-width="2.5"/><rect x="-14" y="-13" width="28" height="12" rx="3" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/><path d="M-11 -1L-17 11M11 -1L17 11" stroke="${INK}" stroke-width="2.5"/></g>`;
const droneFromAbove = (x: number, y: number, turn = 0) => {
  const arms = [[-12, -12], [12, -12], [12, 12], [-12, 12]];
  return `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-12 -12L12 12M12 -12L-12 12" stroke="${INK}" stroke-width="3"/>${arms.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="8" fill="#fff" fill-opacity=".8" stroke="${INK}" stroke-width="2"/>`).join('')}<rect x="-6" y="-7" width="12" height="14" rx="3" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/></g>`;
};

const hook = () => {
  const y = (meters: number) => 380 - meters * 74;
  const levels: [number, string, string][] = [
    [4.5, '4.5 m', 'takeoff'],
    [3.7, '3.7 m', 'search and align'],
    [2.05, '2.05 m', 'release'],
  ];
  const hose = y(1.7);
  return [
    `<path d="M60 380H550" stroke="${BROWN}" stroke-width="3"/>`,
    ...levels.map(([h, meters, text]) => `<path d="M60 ${y(h)}H${h === 2.05 ? 550 : 330}" stroke="#b9c6b4" stroke-width="1.5" stroke-dasharray="5 6"/><text x="52" y="${y(h) + 5}" text-anchor="end">${meters}</text><text class="soft" x="66" y="${y(h) - 8}">${text}</text>`),
    `<text x="52" y="${hose + 5}" text-anchor="end">1.7 m</text>`,
    `<path d="M66 ${hose}H550" stroke="${RED}" stroke-width="7"/><circle cx="478" cy="${hose}" r="22" fill="${ORANGE}" stroke="${INK}" stroke-width="2"/>`,
    droneFromSide(250, y(3.7), 1, 0.28),
    droneFromSide(250, y(2.05) - 18),
    `<path d="M259 ${y(2.05) - 19}V${hose - 14}q0 13 13 13q11 0 11 -11" fill="none" stroke="#caa000" stroke-width="5" stroke-linecap="round"/>`,
    `<path d="M250 ${y(3.7) + 18}V${y(2.05) - 48}" stroke="${BROWN}" stroke-width="2" stroke-dasharray="3 5"/>${tip(250, y(2.05) - 38, 90)}`,
    `<path d="M270 ${hose + 40}H478M270 ${hose + 32}V${hose + 48}M478 ${hose + 32}V${hose + 48}" stroke="${INK}" stroke-width="1.8"/><text x="374" y="${hose + 62}" text-anchor="middle">80 cm</text>`,
    `<text class="soft" x="478" y="${hose - 32}" text-anchor="middle">sphere</text><text class="soft" x="112" y="${hose + 24}">hose</text>`,
  ].join('');
};

const indoor25 = () =>
  [
    `<path d="M10 262H590" stroke="${BROWN}" stroke-width="3"/>`,
    ...[0, 1, 2, 3, 4].map((i) => `<path d="M${112 + i * 40} 262V130L${124 + i * 40} 118V250" fill="none" stroke="${ORANGE}" stroke-width="5" stroke-linejoin="round"/>`),
    droneFromSide(52, 188, 0.8),
    `<path d="M92 184H314" stroke="${GREEN}" stroke-width="3"/>${tip(324, 184, 0, GREEN)}`,
    `<path d="M92 284H322M92 277V291M322 277V291" stroke="${INK}" stroke-width="1.8"/><rect x="172" y="272" width="68" height="24" fill="#fff"/><text x="206" y="290" text-anchor="middle">6.5 m</text>`,
    `<path d="M322 184C352 184 350 92 384 92H436" stroke="${GREEN}" stroke-width="3" fill="none" stroke-dasharray="7 6"/>`,
    droneFromSide(480, 96, 0.8, 0.35),
    `<path d="M480 112V160" stroke="${GREEN}" stroke-width="3"/>${tip(480, 172, 90, GREEN)}`,
    droneFromSide(480, 206, 0.8),
    `<rect x="424" y="234" width="112" height="14" rx="2" fill="#fff" stroke="${INK}" stroke-width="2.5"/><path d="M446 248V258M514 248V258" stroke="${INK}" stroke-width="3"/><path d="M400 262H382M560 262H578" stroke="${INK}" stroke-width="2"/>${tip(376, 270, 180, INK)}${tip(584, 270, 0, INK)}`,
    `<text class="soft" x="204" y="106" text-anchor="middle">five gates</text><text class="soft" x="552" y="150" text-anchor="middle">8 cm/s</text>`,
    number(52, 146, 1),
    number(206, 158, 2),
    number(400, 64, 3),
    number(528, 196, 4),
  ].join('');

const cbrmap = () => {
  const points: [number, number][] = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) points.push([50 + i * 80, 350 - (i % 2 ? 4 - j : j) * 75]);
  const bases: [number, number, boolean][] = [
    [96, 240, true],
    [252, 92, true],
    [338, 242, false],
  ];
  return [
    `<rect x="16" y="16" width="388" height="368" rx="4" fill="#f3f6ee" stroke="${INK}" stroke-width="2.5"/>`,
    `<path d="M${points.map((p) => p.join(' ')).join('L')}" fill="none" stroke="${GREEN}" stroke-width="2" stroke-dasharray="6 6"/>`,
    ...points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${GREEN}"/>`),
    ...bases.map(([x, y, visited]) => `${visited ? `<circle cx="${x}" cy="${y}" r="54" fill="${ORANGE}" fill-opacity=".16" stroke="${ORANGE}" stroke-width="2" stroke-dasharray="4 5"/>` : ''}<rect x="${x - 19}" y="${y - 19}" width="38" height="38" fill="${BLUE}"/><circle cx="${x}" cy="${y}" r="12" fill="none" stroke="#fff" stroke-width="3"/>`),
    `<rect x="222" y="142" width="140" height="122" fill="${BLUE}" fill-opacity=".1" stroke="${BLUE}" stroke-width="2"/>`,
    droneFromAbove(290, 200),
    `<path d="M96 259V294" stroke="${INK}" stroke-width="1.8"/><text x="96" y="313" text-anchor="middle">75 cm</text>`,
  ].join('');
};

const slalom = () => {
  const posts: [number, string][] = [
    [130, '#e58ab8'],
    [250, '#1f9bb0'],
    [370, RED],
    [490, '#15181a'],
  ];
  return [
    `<path d="M40 125C80 125 90 62 130 62S190 188 250 188S310 62 370 62S430 188 490 188S550 125 572 125" fill="none" stroke="${GREEN}" stroke-width="3" stroke-dasharray="8 6"/>${tip(584, 125, 0, GREEN)}`,
    ...posts.map(([x, color]) => `<rect x="${x - 17}" y="108" width="34" height="34" fill="#c9a77c" stroke="${INK}" stroke-width="1.5"/><circle cx="${x}" cy="125" r="8" fill="${color}" stroke="${INK}" stroke-width="1.5"/>`),
    droneFromAbove(40, 125, 90),
    `<path d="M58 125L112 117M58 125L112 133" stroke="${BLUE}" stroke-width="1.8"/>`,
  ].join('');
};

const line23 = () =>
  [
    `<rect x="10" y="10" width="460" height="310" rx="8" fill="#4d5a50"/>`,
    `<path d="M170 320C190 250 235 215 262 165S300 70 352 10" stroke="${ORANGE}" stroke-width="17" fill="none"/>`,
    `<rect x="40" y="118" width="400" height="94" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-width="2.5"/>`,
    `<path d="M229 212L286 118" stroke="#9fe0ff" stroke-width="4"/><path d="M240 24V306" stroke="#fff" stroke-width="1.8" stroke-dasharray="5 6"/>`,
    `<path d="M240 165H258" stroke="#ffe14d" stroke-width="5"/><circle cx="257" cy="165" r="7" fill="#ffe14d" stroke="${INK}" stroke-width="1.5"/>`,
    `<path d="M240 100A65 65 0 0 1 274 110" fill="none" stroke="#ffe14d" stroke-width="3"/>`,
    `<text class="light" x="252" y="92">angle</text><text class="light" x="270" y="190">distance</text><text class="light" x="50" y="140">600 × 130</text>`,
  ].join('');

export const DRAWINGS: Record<string, DrawingData> = {
  hook: {
    box: '-18 0 578 410',
    label: 'The drone comes down beside the sphere until the hook reaches the hose',
    svg: hook(),
    steps: [
      ['The hose', 'gives the angle to turn and how far forward to go.'],
      ['The sphere', 'gives how far to move sideways.'],
      ['The lidar', 'gives the height, and with it how many pixels make a meter.'],
      ['The hook', 'has its own place in the image, calculated again at every height.'],
    ],
  },
  indoor25: {
    box: '0 0 600 300',
    label: 'The drone crosses five gates in one movement and then comes down over a moving platform',
    svg: indoor25(),
    steps: [
      ['Align.', 'The gate stays near the center for five frames.'],
      ['Cross.', 'One movement of 6.5 m, without the camera.'],
      ['Navigate.', 'A depth camera stops the drone if something is ahead.'],
      ['Land.', 'It keeps correcting over the H while it goes down, and lands from 87 cm.'],
    ],
  },
  cbrmap: {
    box: '0 0 420 400',
    label: 'Top view of the arena with the lanes, the photo points, the area the camera sees and the bases already visited',
    svg: cbrmap(),
    steps: [
      ['Photo.', 'At each point of the grid, from 2.4 m. The blue area is what the camera sees.'],
      ['Detect.', 'The model finds the bases in the photo.'],
      ['Place it.', 'The height tells how many meters are in a pixel, and that gives a position on the floor.'],
      ['Compare.', 'Inside an orange circle it is a base already visited, and the drone goes on.'],
      ['Land.', 'If it is new, the drone centers, lands, takes off and continues.'],
    ],
    note: 'The bases are only an example. In the arena their places are not known before the flight.',
  },
  slalom: {
    box: '0 0 600 250',
    label: 'Top view of the four posts with the path passing on alternating sides',
    svg: slalom(),
    steps: [
      ['Search.', 'Move sideways until the color of the next post appears.'],
      ['Center.', 'The column of the post in the image says how far to go sideways.'],
      ['Approach.', 'Its width in pixels becomes a distance, and the drone stops at 1.56 m.'],
      ['Pass.', 'It goes around, and the next post is on the other side.'],
    ],
  },
  line23: {
    box: '0 0 480 330',
    label: 'The image of the camera with the rope, the band that is read, the fitted line, the distance from the center and the angle',
    svg: line23(),
    steps: [
      ['Color.', 'Only the pixels with the color of the rope are kept.'],
      ['Band.', 'A strip in the middle of the image is enough to decide the next movement.'],
      ['Line.', 'The pieces found are joined into one line.'],
      ['Two controllers.', 'The distance from the center moves the drone sideways, and the angle turns it.'],
    ],
  },
};
