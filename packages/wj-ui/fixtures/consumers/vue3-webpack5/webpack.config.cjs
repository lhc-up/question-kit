const path = require('node:path')
const { VueLoaderPlugin } = require('vue-loader')

module.exports = {
    mode: 'production',
    entry: './src/main.js',
    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: 'bundle.js',
        clean: true,
    },
    resolve: {
        alias: {
            vue$: require.resolve('vue/dist/vue.esm-bundler.js'),
        },
        extensions: ['.js', '.vue'],
    },
    module: {
        rules: [
            {
                test: /\.vue$/u,
                loader: 'vue-loader',
            },
            {
                test: /\.css$/u,
                use: ['style-loader', 'css-loader'],
            },
        ],
    },
    optimization: {
        minimize: false,
    },
    plugins: [new VueLoaderPlugin()],
}
