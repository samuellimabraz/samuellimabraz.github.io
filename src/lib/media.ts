import type { ImageMetadata } from 'astro';
import type { SvgComponent } from 'astro/types';
import clips from '~/data/clips.generated.json';

const byName = <T>(files: Record<string, T>) => new Map(Object.entries(files).map(([f, v]) => [f.split('/').pop()!.replace(/\.\w+$/, ''), v]));

const photos = byName(import.meta.glob<ImageMetadata>('/src/media/photos/*', { eager: true, import: 'default' }));
const posters = byName(import.meta.glob<ImageMetadata>('/src/media/posters/*', { eager: true, import: 'default' }));
const drawings = byName(import.meta.glob<SvgComponent & ImageMetadata>('/src/media/drawings/*.svg', { eager: true, import: 'default' }));

const need = <T>(map: Map<string, T>, name: string, where: string): T => {
  const found = map.get(name);
  if (!found) throw new Error(`"${name}" was not found in ${where}.`);
  return found;
};

export interface ClipInfo {
  w: number;
  h: number;
  duration: number;
  /** av1Bytes is 0 when the clip only exists in H.264 */
  sizes: { w: number; h: number; bytes: number; av1Bytes: number }[];
}

export const photo = (name: string) => need(photos, name, 'src/media/photos');
export const drawing = (name: string) => need(drawings, name, 'src/media/drawings');
export const poster = (id: string) => need(posters, id, 'src/media/posters, run "npm run media"');
export const clip = (id: string): ClipInfo => {
  const found = (clips as Record<string, ClipInfo>)[id];
  if (!found) throw new Error(`The clip "${id}" was not found. Add it to media/clips.json and run "npm run media".`);
  return found;
};

/**
 * The part of "sizes" for phones, for pictures as wide as the page. Phones with three pixels for each point get one size
 * less, because the difference cannot be seen and the file is half
 */
export const ON_PHONE = '(max-width: 700px) and (min-resolution: 2.6dppx) 80vw, (max-width: 700px) 100vw';

/** widths offered to the browser, never larger than the file */
export const widthsFor = (image: ImageMetadata, max = 1600) => {
  const top = Math.min(image.width, max);
  return [...[200, 420, 640, 960, 1300].filter((w) => w < top * 0.88), top];
};
