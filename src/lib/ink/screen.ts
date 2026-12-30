/** the picture of a camera beside a scene, with the values that the mission reads from it */
import { INK, label, type Pen, type Point } from './pen';

export interface Reading {
  name: string;
  track: string;
}

/** "content" is drawn inside the picture, which is "width" by "height" */
export const screen = (pen: Pen, id: string, [width, height]: [number, number], content: string, readings: Reading[] = [], { cross = true, column = 92 } = {}) => {
  const frame: Point[] = [[0, 0], [width, 0], [width, height], [0, height]];
  return [
    `<g transform="translate(5 5) scale(.97)"><clipPath id="${id}"><path d="M0 0H${width}V${height}H0z"/></clipPath>`,
    pen.fill(frame, '#e4eced'),
    `<g clip-path="url(#${id})">${cross ? `<path d="M${width / 2} 0V${height}M0 ${height / 2}H${width}" stroke="${INK}" stroke-opacity=".35" stroke-dasharray="4 5"/>` : ''}${content}</g>`,
    pen.edges(frame, { width: 2, over: 4 }),
    ...readings.map(({ name, track }, i) => label([0, height + 30 + i * 25], name) + label([column, height + 30 + i * 25], '', { track, name: 'value' })),
    '</g>',
  ].join('');
};
export const screenHeight = (height: number, readings: number) => height + 18 + readings * 25;
