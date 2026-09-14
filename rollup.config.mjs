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
        intro: `var atob = typeof globalThis !== 'undefined' && typeof globalThis.atob === 'function' ? globalThis.atob.bind(globalThis) : function (input) {
  var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  var output = ''
  var buffer = 0
  var bits = 0
  for (var index = 0; index < input.length; index += 1) {
    var character = input.charAt(index)
    if (character === '=') break
    var value = alphabet.indexOf(character)
    if (value < 0) continue
    buffer = (buffer << 6) | value
    bits += 6
    if (bits >= 8) {
      bits -= 8
      output += String.fromCharCode((buffer >> bits) & 255)
    }
  }
  return output
}`,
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
