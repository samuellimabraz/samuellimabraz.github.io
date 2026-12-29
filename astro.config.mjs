import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://samuellimabraz.github.io',
  trailingSlash: 'always',
  // 'jsx' would remove the spaces between inline elements
  compressHTML: true,
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  // the texts are written with the punctuation they should have, so nothing is changed when they are rendered
  markdown: { processor: satteri({ features: { smartPunctuation: false } }), syntaxHighlight: false },
  integrations: [mdx(), sitemap()],
  devToolbar: { enabled: false },
  vite: {
    // polling, because many editors and tools can use up the file watchers of the system
    server: { watch: { usePolling: true, interval: 1000 } },
    build: { chunkSizeWarningLimit: 900 },
  },
});
