export const packageContract = {
  name: '@liyun-fe/wj-core',
  inlineDependencies: [],
  entries: {
    '.': {
      source: 'src/index.ts',
      import: './dist/index.js',
      types: './dist/index.d.ts',
    },
  },
  files: ['dist', 'README.md', 'CHANGELOG.md'],
  consumerFiles: ['dist', 'README.md', 'CHANGELOG.md'],
  sideEffects: false,
}
