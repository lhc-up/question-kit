export const dependencyPolicy = {
    '@changesets/cli': {
        purpose:
            'Manage independent package versions and changelog entries in temporary and release workflows.',
        alternatives:
            'Custom version and changelog mutation was rejected because Changesets provides an established, auditable release model.',
        expectedLicense: 'MIT',
    },
    '@eslint/js': {
        purpose: 'ESLint JavaScript rule baseline.',
        alternatives:
            'Biome; not selected because the current Vue and TypeScript lint stack uses ESLint plugins.',
    },
    '@liyun-fe/editor': {
        purpose: 'First-party editor contract consumed by the UI package.',
        alternatives:
            'No source-copy fallback; consume the formal package contract.',
        expectedLicense: 'UNLICENSED',
    },
    '@liyun-fe/wj-core': {
        purpose:
            'First-party questionnaire runtime contract consumed by the UI package.',
        alternatives:
            'No source-copy fallback; consume the formal package contract.',
        expectedLicense: 'UNLICENSED',
    },
    '@rollup/plugin-typescript': {
        purpose: 'Compile TypeScript modules in the Rollup build.',
        alternatives:
            'A separate tsc transform; not selected to keep one Rollup module graph.',
    },
    '@tiptap/core': {
        purpose:
            'Freeze the framework-neutral Tiptap editor runtime used by the compatibility PoCs.',
        alternatives:
            'A different rich-text runtime was deferred until the real Vue consumer matrix is verified.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-table': {
        purpose:
            'Provide the official table Schema and commands for the table capability.',
        alternatives:
            'A custom table implementation would duplicate official structure repair and selection behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-table-row': {
        purpose: 'Provide the official table row node used by TableKit.',
        alternatives:
            'A custom row node would duplicate the official table schema.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-table-cell': {
        purpose: 'Provide the official table cell node used by TableKit.',
        alternatives:
            'A custom cell node would duplicate the official table schema.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-table-header': {
        purpose: 'Provide the official table header node used by TableKit.',
        alternatives:
            'A custom header node would duplicate the official table schema.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-underline': {
        purpose:
            'Provide the official underline Mark for the default text capability.',
        alternatives:
            'A custom underline Mark would duplicate official HTML parsing and command behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-text-style': {
        purpose:
            'Provide official text style Mark support for font and size formatting.',
        alternatives:
            'Custom style marks would duplicate official Tiptap behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-color': {
        purpose: 'Provide official text color and background color marks.',
        alternatives:
            'Custom color marks would duplicate official HTML conversion.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-highlight': {
        purpose: 'Provide official highlight/background Mark support.',
        alternatives:
            'Custom highlight marks would duplicate official behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-font-family': {
        purpose: 'Provide official font family Mark support.',
        alternatives:
            'Custom font family marks would duplicate official behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-text-align': {
        purpose: 'Provide official paragraph and heading alignment commands.',
        alternatives:
            'Custom alignment commands would duplicate official behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-subscript': {
        purpose: 'Provide official subscript Mark support.',
        alternatives:
            'Custom subscript marks would duplicate official behavior.',
        expectedLicense: 'MIT',
    },
    '@tiptap/extension-superscript': {
        purpose: 'Provide official superscript Mark support.',
        alternatives:
            'Custom superscript marks would duplicate official behavior.',
        expectedLicense: 'MIT',
    },
    '@rollup/plugin-node-resolve': {
        purpose:
            'Resolve official capability dependencies into standalone subpath bundles.',
        alternatives:
            'Leaving unresolved imports would force consumers to install internal build dependencies.',
    },
    '@tiptap/pm': {
        purpose:
            'Provide the Tiptap-managed ProseMirror package line for the compatibility PoCs.',
        alternatives:
            'Directly selecting independent ProseMirror packages risks duplicate runtime versions.',
        expectedLicense: 'MIT',
    },
    '@tiptap/starter-kit': {
        purpose:
            'Provide the baseline Tiptap extension set for the real consumer mount smoke tests.',
        alternatives:
            'Hand-assembling extensions would not exercise the intended Tiptap consumer path.',
        expectedLicense: 'MIT',
    },
    '@types/node': {
        purpose: 'Type the Node-based build and verification scripts.',
        alternatives: 'Handwritten Node declarations are not maintainable.',
    },
    '@vitejs/plugin-vue': {
        purpose: 'Compile Vue SFCs in the Vue 3 component test environment.',
        alternatives:
            'Direct compiler-sfc wiring; not selected because Vitest already uses Vite.',
    },
    '@vue/compiler-sfc': {
        purpose: 'Compile Vue 3 SFCs for component tests.',
        alternatives:
            'No compatible SFC test compilation without a Vue compiler.',
    },
    '@vue/test-utils': {
        purpose: 'Mount Vue 3 components in focused unit tests.',
        alternatives:
            'Browser-only tests are slower and provide less focused diagnostics.',
    },
    'es-module-lexer': {
        purpose: 'Parse ESM imports for the published module graph.',
        alternatives:
            'Regular-expression parsing was rejected because it is not a structured module parser.',
    },
    eslint: {
        purpose: 'Run static JavaScript and TypeScript checks.',
        alternatives:
            'Biome; not selected because the current Vue plugin coverage is required.',
    },
    'eslint-config-prettier': {
        purpose: 'Disable ESLint formatting rules that conflict with Prettier.',
        alternatives:
            'Manual rule duplication would drift across independent repositories.',
    },
    'eslint-plugin-vue': {
        purpose: 'Lint the cross-version Vue SFC source.',
        alternatives:
            'Manual template checks do not provide equivalent Vue AST coverage.',
    },
    globals: {
        purpose:
            'Declare standard Node and browser globals in flat ESLint config.',
        alternatives:
            'Maintaining global name lists locally would be error-prone.',
    },
    jsdom: {
        purpose: 'Provide a DOM for Vue 3 component unit tests.',
        alternatives:
            'A real browser is reserved for consumer fixtures and is slower for unit tests.',
    },
    playwright: {
        purpose:
            'Verify real rendering in the three isolated consumer fixtures.',
        alternatives:
            'DOM emulation cannot validate webpack output in a real browser.',
    },
    postcss: {
        purpose: 'Emit the single CSS artifact and its source map.',
        alternatives:
            'Manual source-map generation would duplicate established parsing behavior.',
    },
    prettier: {
        purpose: 'Enforce deterministic source formatting.',
        alternatives:
            'dprint; not selected to preserve the established JavaScript toolchain.',
    },
    publint: {
        purpose: 'Validate the staged npm package contract.',
        alternatives:
            'Local assertions remain complementary but do not replace publint coverage.',
    },
    rollup: {
        purpose:
            'Build ESM/ES2015 package artifacts and expose bundle module metadata.',
        alternatives:
            'tsup or Vite library mode would add wrappers not required by the frozen contract.',
    },
    semver: {
        purpose:
            'Parse and compare release versions for the local release state machine.',
        alternatives:
            'Handwritten SemVer parsing was rejected because version precedence and prerelease syntax are standardized behavior.',
        expectedLicense: 'ISC',
    },
    stylelint: {
        purpose: 'Lint the unique UI CSS source.',
        alternatives:
            'ESLint does not parse CSS with equivalent rule coverage.',
    },
    tar: {
        purpose:
            'Extract the actual npm tarball for API and documentation verification.',
        alternatives:
            'Shell tar commands were rejected to keep cross-platform Node orchestration.',
    },
    tslib: {
        purpose:
            'Support TypeScript helper emission when required by compilation.',
        alternatives: 'Inlining helpers can duplicate code across outputs.',
    },
    typescript: {
        purpose:
            'Develop, typecheck, emit declarations, and parse the current public API.',
        alternatives:
            'No equivalent compiler can validate the TypeScript declaration contract.',
    },
    'typescript-5-0': {
        purpose:
            'Verify the public declarations against the frozen TypeScript 5.0.4 lower bound.',
        alternatives:
            'Using only the development compiler would miss lower-bound regressions.',
    },
    vite: {
        purpose:
            'Serve and bundle the local Editor playground without entering the published package.',
        alternatives:
            'A handwritten static server was rejected because Vite provides the standard development and production preview toolchain.',
        expectedLicense: 'MIT',
    },
    'typescript-eslint': {
        purpose: 'Parse and lint TypeScript with ESLint flat config.',
        alternatives:
            'Biome; not selected because the established ESLint stack is shared with Vue linting.',
    },
    vitest: {
        purpose: 'Run deterministic non-watch package unit tests.',
        alternatives:
            'Jest; not selected because Vitest integrates with the ESM/Vite toolchain.',
    },
    vue: {
        purpose:
            'Provide the host peer contract and Vue 3 unit-test runtime for the UI package.',
        alternatives:
            'The package exists specifically to support the frozen Vue compatibility matrix.',
    },
    'vue-eslint-parser': {
        purpose: 'Parse Vue SFC templates for ESLint.',
        alternatives:
            'No generic JavaScript parser provides equivalent SFC template parsing.',
    },
    yalc: {
        purpose:
            'Distribute staged packages for local-only cross-repository development.',
        alternatives:
            'Tarballs remain the formal acceptance path; npm link was rejected due to symlink behavior.',
    },
}
