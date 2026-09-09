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
    './media': {
      source: 'src/media.ts',
      import: './dist/media.js',
      types: './dist/media.d.ts',
    },
    './table': {
      source: 'src/table.ts',
      import: './dist/table.js',
      types: './dist/table.d.ts',
    },
    './formula': {
      source: 'src/formula.ts',
      import: './dist/formula.js',
      types: './dist/formula.d.ts',
    },
    './fraction': {
      source: 'src/fraction.ts',
      import: './dist/fraction.js',
      types: './dist/fraction.d.ts',
    },
    './attachments': {
      source: 'src/attachments.ts',
      import: './dist/attachments.js',
      types: './dist/attachments.d.ts',
    },
    './blank': {
      source: 'src/blank.ts',
      import: './dist/blank.js',
      types: './dist/blank.d.ts',
    },
  },
  files: ['dist', 'README.md', 'CHANGELOG.md'],
  consumerFiles: ['dist', 'README.md', 'CHANGELOG.md'],
  sideEffects: false,
}
