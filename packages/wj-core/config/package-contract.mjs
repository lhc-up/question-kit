export const packageContract = {
    name: '@liyun-fe/wj-core',
    inlineDependencies: ['jsep', 'parse5'],
    bundleAllowlist: ['entities', 'jsep', 'parse5', 'tslib'],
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
