export const dependencyPolicy = {
    '@babel/core': {
        purpose: 'Run the complete Rollup output syntax conversion.',
        alternatives:
            'Per-source transforms were rejected because private dependency output must satisfy the same ES2015 ceiling.',
        expectedLicense: 'MIT',
    },
    '@babel/preset-env': {
        purpose:
            'Select syntax transforms required by the ES2015 output target.',
        alternatives:
            'A handwritten transform list would drift as private dependency syntax changes.',
        expectedLicense: 'MIT',
    },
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
    '@rollup/plugin-babel': {
        purpose: 'Apply Babel to the complete generated Rollup chunk.',
        alternatives:
            'Source-only Babel would leave modern syntax from bundled parser dependencies untransformed.',
        expectedLicense: 'MIT',
    },
    '@rollup/plugin-node-resolve': {
        purpose:
            'Resolve approved private parser dependencies into the bundle graph.',
        alternatives:
            'Leaving parser imports external would violate the consumer manifest and isolation contract.',
        expectedLicense: 'MIT',
    },
    '@types/node': {
        purpose: 'Type the Node-based build and verification scripts.',
        alternatives: 'Handwritten Node declarations are not maintainable.',
    },
    acorn: {
        purpose:
            'Parse the final ESM artifact with an exact ES2015 grammar ceiling.',
        alternatives:
            'Regular-expression syntax checks cannot reliably distinguish ECMAScript grammar versions.',
        expectedLicense: 'MIT',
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
    jsep: {
        purpose:
            'Parse the frozen cross-blank expression syntax into a private tree before Core whitelist compilation.',
        alternatives:
            'A handwritten expression parser was rejected for precedence and error-location risk; mathjs was rejected because its execution language and runtime are much broader than the questionnaire contract.',
        expectedLicense: 'MIT',
    },
    playwright: {
        purpose:
            'Run the isolated Chromium consumer for the framework-neutral Core tarball.',
        alternatives:
            'Node DOM emulation cannot prove that the final ESM bundle loads in a real browser.',
        expectedLicense: 'Apache-2.0',
    },
    parse5: {
        purpose:
            'Parse legacy questionnaire HTML fragments into a private syntax tree for bounded StemModel extraction.',
        alternatives:
            'Browser DOM APIs are unavailable in Node and mini-program runtimes; handwritten HTML parsing was rejected because entity decoding and malformed-fragment recovery are standardized behavior.',
        expectedLicense: 'MIT',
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
    'rollup-plugin-dts': {
        purpose:
            'Bundle internal declaration modules into the single package-root declaration.',
        alternatives:
            'Publishing the raw tsc declaration tree would expose private runtime and parser module paths.',
        expectedLicense: 'LGPL-3.0-only',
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
            'Serve and bundle the local Core playground without entering the published package.',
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
