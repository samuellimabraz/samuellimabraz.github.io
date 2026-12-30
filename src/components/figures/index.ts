/** the moving drawings, by the name used in <Diagram name="..." /> */
import type { FigureData } from '~/lib/ink/figure';
import { convolutionFigure } from './convolution';
import { courseFigure } from './course';
import { hookFigure } from './hook';
import { mappingFigure } from './mapping';
import { mazeFigure } from './maze';
import { platformFigure } from './platform';
import { ropeFigure } from './rope';
import { slalomFigure } from './slalom';

export const FIGURES: Record<string, () => FigureData> = {
  convolution: convolutionFigure,
  course: courseFigure,
  hook: hookFigure,
  indoor25: platformFigure,
  cbrmap: mappingFigure,
  maze: mazeFigure,
  slalom: slalomFigure,
  line23: ropeFigure,
};
