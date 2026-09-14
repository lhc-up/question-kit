import typescript from '@rollup/plugin-typescript'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import { packageContract } from './config/package-contract.mjs'

const makeConfig = ([publicPath, entry]) => ({
    input: entry.source,
    output: {
        file: entry.import.replace(/^\.\//u, ''),
        format: 'es',
        sourcemap: true,
    },
    plugins: [
        nodeResolve({ browser: true }),
        typescript({
            tsconfig: './tsconfig.json',
            declaration: false,
            declarationMap: false,
            noEmit: false,
            sourceMap: true,
            inlineSources: true,
        }),
    ],
    treeshake: publicPath !== '.',
})

export default Object.entries(packageContract.entries).map(makeConfig)
