import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// eslint-plugin-react-hooks 7 absorbed the React Compiler rules. This project ran them as warnings.
const compilerRulesAsWarnings = Object.fromEntries(
    Object.keys(reactHooks.configs.recommended.rules)
        .filter((rule) => rule !== 'react-hooks/rules-of-hooks')
        .map((rule) => [rule, 'warn']),
);

export default defineConfig([
    globalIgnores(['dist']),
    {
        extends: [js.configs.recommended, tseslint.configs.recommended],
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser,
        },
        plugins: {
            'react-hooks': reactHooks,
            'react-refresh': reactRefresh,
        },
        rules: {
            ...reactHooks.configs.recommended.rules,
            ...compilerRulesAsWarnings,
            'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
        },
    },
]);
