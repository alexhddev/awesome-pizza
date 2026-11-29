import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // Undo vi.spyOn() mocks (Date.now, Math.random) after every test.
    restoreMocks: true,
  },
});
