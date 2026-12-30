/** names of the media files, without loading them. The build stops when a page asks for one that does not exist */
import clips from '~/data/clips.generated.json';

const names = (files: Record<string, unknown>) => new Set(Object.keys(files).map((f) => f.split('/').pop()!.replace(/\.\w+$/, '')));

const photos = names(import.meta.glob('/src/media/photos/*'));
const drawings = names(import.meta.glob('/src/media/drawings/*.svg'));

export const hasPhoto = (name: string) => photos.has(name);
export const hasDrawing = (name: string) => drawings.has(name);
export const hasClip = (name: string) => name in clips;
