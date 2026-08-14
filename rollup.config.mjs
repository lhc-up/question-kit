import typescript from '@rollup/plugin-typescript'

const external = (id) =>
  id === 'vue' ||
  id === '@liyun-fe/wj-core' ||
  id === '@liyun-fe/editor' ||
  id.endsWith('.vue')

export default {
  input: {
    index: 'src/index.ts',
    shell: 'src/shell.ts',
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
    }),
  ],
}
