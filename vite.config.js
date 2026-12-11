export default {
  base: './',
  build: { chunkSizeWarningLimit: 8000 },
  test: { include: ['tests/**/*.test.js'], coverage: { provider: 'v8', include: ['src/**/*.js'], reporter: ['text-summary', 'text'] } },
};
