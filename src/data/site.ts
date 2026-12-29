export const SITE = {
  name: 'Samuel Braz',
  fullName: 'Samuel Lima Braz',
  url: 'https://samuellimabraz.github.io/',
  description: 'Projects, competitions and code by Samuel Lima Braz, who works on computer vision and robotics.',
  email: 'samuellimabraz@gmail.com',
  resume: '/Samuel-Lima-Braz-Resume.pdf',
};

export const LINKS = {
  github: { label: 'GitHub', url: 'https://github.com/samuellimabraz' },
  huggingFace: { label: 'Hugging Face', url: 'https://huggingface.co/samuellimabraz' },
  linkedin: { label: 'LinkedIn', url: 'https://br.linkedin.com/in/samuel-lima-braz/en' },
  orcid: { label: 'ORCID', url: 'https://orcid.org/0009-0001-8308-710X' },
};

/** sections of the first page, in the order of the menu */
export const SECTIONS = [
  { id: 'projects', label: 'Projects' },
  { id: 'competitions', label: 'Competitions' },
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'playground', label: 'Playground' },
  { id: 'contact', label: 'Contact' },
] as const;
