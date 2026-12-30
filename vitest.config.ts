import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '~': new URL('./src', import.meta.url).pathname } },
  // some tests train a network, which takes longer on a slow or busy computer
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 60_000 },
});
