export const packageContract = {
  name: '@liyun-fe/editor',
  inlineDependencies: [],
  entries: {
    '.': {
      source: 'src/index.ts',
      import: './dist/index.js',
      types: './dist/index.d.ts',
    },
    './vue2': {
      source: 'src/vue2.ts',
      import: './dist/vue2.js',
      types: './dist/vue2.d.ts',
    },
    './vue3': {
      source: 'src/vue3.ts',
      import: './dist/vue3.js',
      types: './dist/vue3.d.ts',
    },
  },
  files: ['dist', 'README.md', 'CHANGELOG.md'],
  consumerFiles: ['dist', 'README.md', 'CHANGELOG.md'],
  sideEffects: false,
}
