import typescript from '@rollup/plugin-typescript'
import { packageContract } from './config/package-contract.mjs'

export default {
  input: packageContract.entries['.'].source,
  output: {
    file: 'dist/index.js',
    format: 'es',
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
