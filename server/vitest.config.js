import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./src/test/setup.js'],
    // Run test files one by one so database tests never wipe each other's rows.
    fileParallelism: false,
  },
});
