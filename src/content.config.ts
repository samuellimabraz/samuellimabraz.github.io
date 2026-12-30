import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection } from 'astro:content';
import { AREAS } from '~/data/areas';
import { hasClip, hasDrawing, hasPhoto } from '~/lib/media-names';

const media = (kind: string, check: (name: string) => boolean, where: string) =>
  z.string().refine(check, { error: (issue) => `There is no ${kind} called "${issue.input}". It should be in ${where}.` });

/** the picture that opens the page and the card. Exactly one of clip, photo, drawing and symbols */
const cover = z
  .object({
    clip: media('clip', hasClip, 'media/clips.json').optional(),
    photo: media('photo', hasPhoto, 'src/media/photos').optional(),
    drawing: media('drawing', hasDrawing, 'src/media/drawings').optional(),
    symbols: z.string().optional(),
    caption: z.string().optional(),
    /** shows the whole picture on white, for plots, screens and drawings */
    fit: z.boolean().default(false),
    /** which part stays visible in the card, as in CSS object-position */
    position: z.string().optional(),
  })
  .strict()
  .refine((c) => [c.clip, c.photo, c.drawing, c.symbols].filter(Boolean).length === 1, 'A cover needs exactly one of clip, photo, drawing or symbols.')
  .refine((c) => c.symbols || c.caption, 'The cover needs a caption.');

const projects = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/projects' }),
  schema: z
    .object({
      title: z.string(),
      /** competition pages leave it out and fill in "competition" */
      area: z.enum(AREAS.map((a) => a.id) as [string, ...string[]]).optional(),
      /** position inside its area, smaller first */
      order: z.number().default(100),
      /** larger card at the top of the page, with one sentence that proves the project */
      featured: z.string().optional(),
      when: z.string().optional(),
      role: z.string().optional(),
      /** the first sentence goes on the card, all of it opens the page */
      summary: z.string(),
      cover,
      /** opens the page with an interactive piece in place of the cover */
      lead: z.enum(['signature']).optional(),
      /** results that matter to a visitor and stay true with time, not settings of the code or counts that grow */
      numbers: z.array(z.object({ value: z.string(), label: z.string() }).strict()).max(3).default([]),
      repo: z.url().optional(),
      files: z.array(z.object({ path: z.string(), about: z.string() }).strict()).default([]),
      builtWith: z.string().optional(),
      links: z.array(z.object({ label: z.string(), url: z.string() }).strict()).default([]),
      competition: z
        .object({
          /** id of the ArUco marker beside it, from 0 to 6 */
          marker: z.number().int().min(0).max(6),
          /** first day of the month of the event, only used to sort */
          date: z.iso.date(),
          place: z.string(),
          result: z.string().optional(),
          resultNote: z.string().optional(),
          award: z.string().optional(),
          photo: media('photo', hasPhoto, 'src/media/photos'),
          position: z.string().default('50% 50%'),
          mine: z.string(),
          /** software of this competition registered at INPI, the Brazilian patent and trademark office */
          registrations: z.array(z.object({ title: z.string(), number: z.string().regex(/^BR\d{12}-\d$/, 'A registration number looks like BR512026002280-0.') }).strict()).default([]),
          /** who took the photo */
          credit: z.string().optional(),
        })
        .strict()
        .optional(),
    })
    .strict()
    .refine((p) => Boolean(p.area) !== Boolean(p.competition), 'A page needs either an area or a competition.')
    .refine((p) => !p.files.length || p.repo, 'The list of files needs the address of the repo.'),
});

export const collections = { projects };
