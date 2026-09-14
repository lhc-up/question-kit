import typescript from '@rollup/plugin-typescript'
import { packageContract } from './config/package-contract.mjs'

const external = (id) =>
    id === 'vue' ||
    id === '@liyun-fe/wj-core' ||
    id === '@liyun-fe/editor' ||
    id.endsWith('.vue')

export default {
    input: {
        index: packageContract.entries['.'].source,
        shell: packageContract.entries['./shell'].source,
    },
    external,
    output: {
        dir: 'dist',
        format: 'es',
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        sourcemap: true,
    },
    plugins: [
        typescript({
            tsconfig: './tsconfig.json',
            declaration: false,
            declarationMap: false,
            noEmit: false,
            sourceMap: true,
            inlineSources: true,
        }),
    ],
}
