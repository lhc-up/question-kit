import eslint from '@eslint/js'
import prettier from 'eslint-config-prettier'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
    {
        ignores: [
            'dist/**',
            'node_modules/**',
            '.staging/**',
            '.artifacts/**',
            'coverage/**',
        ],
    },
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
    ...pluginVue.configs['flat/recommended'],
    {
        files: ['**/*.{js,mjs,ts}'],
        languageOptions: {
            globals: globals.node,
        },
    },
    {
        files: ['**/*.vue'],
        languageOptions: {
            globals: globals.browser,
        },
    },
    {
        files: ['fixtures/consumers/**/src/**/*.js'],
        languageOptions: {
            globals: globals.browser,
        },
    },
    {
        files: ['fixtures/consumers/**/webpack.config.cjs'],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.commonjs,
            },
        },
        rules: {
            '@typescript-eslint/no-require-imports': 'off',
        },
    },
    prettier,
)
