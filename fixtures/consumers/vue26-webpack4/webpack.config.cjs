const path = require('node:path')
const VueLoaderPlugin = require('vue-loader/lib/plugin')

module.exports = {
    mode: 'production',
    entry: './src/main.js',
    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: 'bundle.js',
        hashFunction: 'sha256',
    },
    resolve: {
        alias: {
            vue$: require.resolve('vue/dist/vue.esm.js'),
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
