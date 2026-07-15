/** @type {import('vitest/config').UserConfig} */
module.exports = {
  test: {
    environment: 'node',
    globals: false,
    pool: 'threads',
    include: [
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
    ],
    exclude: [
      'node_modules/**',
      '.vite/**',
      'dist/**',
      'build/**',
      'coverage/**',
    ],
    coverage: {
      provider: 'v8',
      all: false,
      reporter: [
        'text',
        'html',
      ],
      exclude: [
        'node_modules/**',
        '.vite/**',
        'dist/**',
        'build/**',
        'coverage/**',
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/**/*.d.ts',
        'src/main.ts',
        'src/preload.ts',
        'src/renderer.tsx',
        'src/components/**',
      ],
    },
  },
};
