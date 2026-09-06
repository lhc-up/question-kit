import { getBabelOutputPlugin } from '@rollup/plugin-babel'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import typescript from '@rollup/plugin-typescript'
import presetEnv from '@babel/preset-env'
import { packageContract } from './config/package-contract.mjs'

export default {
  input: packageContract.entries['.'].source,
  output: {
    file: 'dist/index.js',
    format: 'es',
    sourcemap: true,
    plugins: [
      getBabelOutputPlugin({
        babelrc: false,
        configFile: false,
        presets: [
          [
            presetEnv,
            {
              modules: false,
              targets: { chrome: '49' },
              useBuiltIns: false,
            },
          ],
        ],
      }),
    ],
  },
  plugins: [
    nodeResolve({ browser: true, preferBuiltins: true }),
    typescript({
      tsconfig: './tsconfig.json',
      include: ['src/**/*.ts'],
      declaration: false,
      declarationMap: false,
      noEmit: false,
      sourceMap: true,
      inlineSources: true,
    }),
  ],
}
