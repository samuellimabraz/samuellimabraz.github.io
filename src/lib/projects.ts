import { getCollection, type CollectionEntry } from 'astro:content';
import { AREAS } from '~/data/areas';

export type Project = CollectionEntry<'projects'>;
export type Competition = Project & { data: { competition: NonNullable<Project['data']['competition']> } };

const areaIndex = (p: Project) => AREAS.findIndex((a) => a.id === p.data.area);

/** projects by area and order, without the competitions */
export const getProjects = async () =>
  (await getCollection('projects')).filter((p) => !p.data.competition).sort((a, b) => areaIndex(a) - areaIndex(b) || a.data.order - b.data.order);

/** competitions, the most recent first */
export const getCompetitions = async () =>
  (await getCollection('projects')).filter((p): p is Competition => Boolean(p.data.competition)).sort((a, b) => b.data.competition.date.localeCompare(a.data.competition.date));

export const pathOf = (id: string) => `/projects/${id}/`;

/** the first sentence of a text */
export const firstSentence = (text: string) => /^.*?\.(?=\s|$)/.exec(text)?.[0] ?? text;

export const monthOf = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
