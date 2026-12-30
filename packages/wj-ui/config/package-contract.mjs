export const packageContract = {
    name: '@liyun-fe/wj-ui',
    inlineDependencies: [],
    entries: {
        '.': {
            source: 'src/index.ts',
            import: './dist/index.js',
            types: './dist/index.d.ts',
        },
        './shell': {
            source: 'src/shell.ts',
            import: './dist/shell.js',
            types: './dist/shell.d.ts',
        },
        './style.css': {
            source: 'src/styles/index.css',
            default: './dist/style.css',
        },
    },
    files: ['dist', 'README.md', 'CHANGELOG.md', 'LICENSE', 'NOTICE'],
    consumerFiles: [
        'dist',
        'shell.js',
        'shell.d.ts',
        'style.css',
        'style.css.map',
        'README.md',
        'CHANGELOG.md',
        'LICENSE',
        'NOTICE',
    ],
    sideEffects: ['./dist/style.css', './style.css'],
    dependencies: {
        '@liyun-fe/wj-core': '0.0.1-alpha.0',
        '@liyun-fe/editor': '0.0.1-alpha.0',
    },
    peerDependencies: {
        vue: '~2.6.14 || ~2.7.16 || ^3.5.41',
    },
}
