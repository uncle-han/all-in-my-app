const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

/**
 * Webpack config for renderer (React) build and dev server.
 * Keeps Electron main process code in `src/main/main.js` to avoid requiring
 * Electron-specific modules while running webpack-cli.
 */
module.exports = {
    mode: process.env.NODE_ENV || 'development',
    entry: path.resolve(__dirname, 'src/renderer/index.jsx'),
    output: {
        path: path.resolve(__dirname, 'build'),
        filename: 'renderer.bundle.js',
        publicPath: '/',
    },
    resolve: {
        extensions: ['.js', '.jsx', '.json'],
    },
    module: {
        rules: [
            {
                test: /\.(js|jsx)$/,
                exclude: /node_modules/,
                use: {
                    loader: 'babel-loader',
                },
            },
            {
                test: /\.css$/i,
                use: ['style-loader', 'css-loader'],
            },
            {
                test: /\.(png|jpe?g|gif|svg)$/i,
                type: 'asset/resource',
            },
        ],
    },
        plugins: [
            new CopyPlugin({
                patterns: [
                    { from: path.resolve(__dirname, 'public'), to: path.resolve(__dirname, 'build') }
                ]
            })
        ],
    devServer: {
        static: {
            directory: path.join(__dirname, 'public'),
        },
        port: 3000,
        hot: true,
        historyApiFallback: true,
        client: {
            overlay: true,
        },
    },
};