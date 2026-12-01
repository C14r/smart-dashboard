import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    {
        ignores: [
            'dist/**',
            'dev-dist/**',
            'node_modules/**',
            'coverage/**',
            'data/**',
            'public/**',
            'src/generated-plugins.css',
        ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ['src/**/*.{ts,tsx}'],
        ignores: ['src/sdk/server.ts'],
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.es2022,
            },
        },
        plugins: {
            'react-hooks': reactHooks,
            'react-refresh': reactRefresh,
        },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
            'react-refresh/only-export-components': [
                'warn',
                { allowConstantExport: true },
            ],
        },
    },
    {
        files: [
            'server.ts',
            'server/**/*.ts',
            'src/sdk/server.ts',
            'vite.config.ts',
            'vite-plugin-dashboard-plugins.ts',
            'dashboard.plugins.ts',
            'vitest.config.ts',
            'tests/**/*.ts',
            'eslint.config.mjs',
        ],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.es2022,
            },
        },
    },
    {
        plugins: {
            unicorn,
        },
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-non-null-assertion': 'warn',
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_',
                },
            ],
            'unicorn/name-replacements': [
                'warn',
                {
                    allowList: {
                        req: true,
                        res: true,
                        props: true,
                        Props: true,
                        ref: true,
                        Ref: true,
                        refs: true,
                        Refs: true,
                    },
                },
            ],
        },
    },
    eslintConfigPrettier,
    {
        rules: {
            curly: ['error', 'all'],
        },
    },
);
