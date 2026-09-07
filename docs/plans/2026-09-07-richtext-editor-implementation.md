# RichText/editor Implementation Plan (superseded draft)

> This work-package draft is retained for history. The authoritative execution plan is [`2026-09-07-richtext-editor-implementation-v2.md`](./2026-09-07-richtext-editor-implementation-v2.md), which separates foundation tasks from capability tasks.

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** Implement `@liyun-fe/editor` as a Vue 2.6/2.7/3 compatible rich-text runtime with default inline media, explicit optional capabilities, and a Core-backed `blank` capability.

**Architecture:** Keep ProseMirror doc as the editor runtime truth and expose a complete `RichTextValue` object to the host. The root package owns the framework-neutral runtime, default text/media capabilities, Viewer modes, security filter, and capability registry; optional capabilities are imported explicitly and registered through one `capabilities` array. `@liyun-fe/editor/blank` uses an optional Core peer/runtime context, while `wj-ui` reuses it without duplicating question logic.

**Tech Stack:** TypeScript, Tiptap/ProseMirror, Vue 2.6/2.7/3 bindings, Rollup, Vitest, real npm tarball consumer fixtures, webpack 4/5, `@tiptap/extension-table`/TableKit, host-injected resource resolver.

---

## Capability Mapping

The 15 tasks below are implementation work packages, not a one-to-one mapping to the 61 inventory rows. Rows are grouped where they share one runtime boundary, schema, dependency, or verification gate.

| Capability rows | Work package | Why grouped |
|---|---|---|
| RT-B001–RT-B010 | Tasks 3–5, 7 | Value contract, runtime, parser/serializer, modes, and bindings form one data-flow boundary |
| RT-B011–RT-B024 | Tasks 6–7 | Text editing, formatting, history, clipboard, and Vue surfaces share the default runtime |
| RT-B025–RT-B026 | Tasks 6–8 | Plain-text mode is an Editor concern; mobile/zoom and media state are renderer/resource concerns |
| RT-X001–RT-X002, RT-X004–RT-X005 | Task 10 | Small document capabilities with independent commands and migration rules |
| RT-X003 | Task 9 | Official TableKit has its own schema, commands, and structural verification |
| RT-X006–RT-X013 | Tasks 6 and 8 | Default media document/rendering plus host resource lifecycle and attachments |
| RT-Q001–RT-Q007 | Task 11 | One Core-backed `blank` capability with three mode renderers |
| RT-Q008 | Task 12 | Coding is a `wj-ui` product surface over the blank renderer |
| RT-H001 | Tasks 3 and 5 | Object persistence contract and serializer boundary |
| RT-H002–RT-H004 | Task 8 | Upload, batch prefetch, resolver, and reload share the host service boundary |
| RT-H005 | Tasks 4 and 14 | Capability selection is validated at runtime and published through package exports |
| RT-C001–RT-C008 | No implementation task | Explicitly not planned; future demand requires a new design decision |

The first version of this plan intentionally uses 15 work packages for review. Before execution, Tasks 6, 8, 10, 11, and 15 must be expanded into atomic 2–5 minute TDD tasks (one RED, one implementation, one verification, one commit boundary where appropriate). The work-package grouping must not be interpreted as permission to implement an entire capability family without intermediate tests.

## Execution Constraints

- Work in the existing `editor` repository and update `wj-ui` only at its integration boundary.
- Follow TDD: every behavior starts with a failing test, then minimal implementation, then focused verification.
- Do not persist Tiptap JSON/ProseMirror doc, runtime resource URLs, answers, or Core runtime state in `RichTextValue`.
- Do not add remote plugin loading, `eval`, arbitrary HTML execution, or direct HTTP/authentication code to Editor.
- Keep `@liyun-fe/wj-core` optional for `editor/blank`; `wj-ui` remains the formal Core consumer and passes the shared runtime context.

### Task 1: Establish Step 3 Traceability and RED Fixtures

**Files:**
- Modify: `editor/tests/public-api.test.ts`
- Create: `editor/tests/step3/traceability.json`
- Create: `editor/tests/step3/value-object.red.test.ts`
- Create: `editor/tests/step3/capability-registry.red.test.ts`
- Modify: `editor/scripts/verify.mjs`

**Steps:**
1. Add the Step 3 requirement/test ID map for the approved capability list and create RED tests for object round-trip and explicit capability registration.
2. Run `npm test` in `editor`; expect the new tests to fail because the runtime and exports do not exist.
3. Add verification checks that every Step 3 requirement is mapped to an executable test and no placeholder API is accepted.
4. Run `npm run verify`; expect RED only from the new behavior tests, with no syntax/configuration failures.
5. Commit: `test: add richtext step3 red fixtures`

### Task 2: Freeze Tiptap/ProseMirror Consumer PoC

**Files:**
- Modify: `editor/package.json`, `editor/package-lock.json`
- Create: `editor/poc/vue26-webpack4/`
- Create: `editor/poc/vue27-webpack4/`
- Create: `editor/poc/vue3-webpack5/`
- Create: `editor/tests/step3/tiptap-compatibility.red.test.ts`
- Modify: `editor/rollup.config.mjs`, `editor/config/dependency-policy.mjs`

**Steps:**
1. Add the candidate Tiptap/ProseMirror packages in a temporary PoC branch of the dependency manifest and create minimal Editor/Viewer consumers for all three Vue versions.
2. Run each PoC install/build/render flow; record exact versions, duplicate ProseMirror instances, Vue binding failures, webpack failures, and bundle output.
3. If the candidate fails any required consumer, test the next compatible version line before writing production code.
4. Freeze the passing versions in `package.json`, lockfile, dependency policy, and a short PoC evidence file.
5. Run `npm ci`, `npm run build`, and all PoC builds; expect exit code 0 and one compatible ProseMirror runtime.
6. Commit: `build: freeze richtext editor compatibility line`

### Task 3: Define `RichTextValue`, ResourceRef, and Capability Types

**Files:**
- Create: `editor/src/value/types.ts`
- Create: `editor/src/resources/types.ts`
- Create: `editor/src/capabilities/types.ts`
- Create: `editor/tests/step3/value-types.test.ts`

**Steps:**
1. Write tests for immutable `RichTextValue` input/output, object-level attachments, inline resource references, and exclusion of ProseMirror JSON, answer state, temporary URL, and credentials.
2. Define public types for `RichTextValue`, resource references, diagnostics, capability descriptors, and Editor modes without freezing implementation-only fields as public API.
3. Run the focused Vitest file; expect it to fail until factories/guards exist.
4. Implement pure constructors/guards and readonly cloning; preserve business extension fields without mutating host objects.
5. Run the focused tests and TypeScript check; expect all pass.
6. Commit: `feat: define richtext value and capability contracts`

### Task 4: Implement Core Runtime, Viewer Modes, and Static Capability Registry

**Files:**
- Create: `editor/src/runtime/editor.ts`
- Create: `editor/src/runtime/viewer.ts`
- Create: `editor/src/runtime/registry.ts`
- Create: `editor/src/runtime/diagnostics.ts`
- Create: `editor/src/index.ts`
- Create: `editor/tests/step3/runtime.red.test.ts`

**Steps:**
1. Write RED tests for one runtime with `editor`, `readonly`, and `interactive` modes; explicit plugin registration before creation; duplicate ID/version conflict rejection; and immutable capability sets.
2. Implement the framework-neutral runtime and registry with creation-time validation, mode dispatch, and disposal.
3. Ensure root imports expose only the common runtime and do not import Core or question-specific modules.
4. Run focused tests and inspect the module graph; expect no Core import from the root entry.
5. Commit: `feat: add editor runtime and capability registry`

### Task 5: Add HTML Security Filter, Tiptap Parser, and Serializer Boundary

**Files:**
- Create: `editor/src/html/sanitize.ts`
- Create: `editor/src/html/parse.ts`
- Create: `editor/src/html/serialize.ts`
- Create: `editor/tests/step3/html-security.test.ts`
- Create: `editor/tests/step3/html-roundtrip.test.ts`

**Steps:**
1. Write tests for script/event removal, dangerous URL rejection, style allowlist, oversized input, unregistered structure normalization, and safe plain-text fallback.
2. Implement layered filtering: global dangerous-content policy first, then registered extension parser rules; never use raw `innerHTML`/`v-html` as the general rendering path.
3. Implement parser/serializer adapters that derive HTML and text from the ProseMirror doc while returning a complete `RichTextValue` object.
4. Run security tests with malicious HTML fixtures; expect no executable nodes or dangerous attributes in output.
5. Commit: `feat: add richtext html security boundary`

### Task 6: Implement Default Text, Formatting, History, Clipboard, and Media Read/Render

**Files:**
- Create: `editor/src/extensions/default.ts`
- Create: `editor/src/extensions/media.ts`
- Create: `editor/src/renderers/media.ts`
- Create: `editor/tests/step3/default-capabilities.test.ts`
- Create: `editor/tests/step3/media-rendering.test.ts`

**Steps:**
1. Write tests for paragraphs, hard breaks, font/size/color/background, bold/italic/underline/emphasis/sub/sup, alignment/indent, ordered lists, undo/redo, clipboard normalization, and inline image/audio/video node serialization.
2. Compose the passing Tiptap extensions into the default capability set; keep toolbar visibility configurable without removing data interpretation.
3. Implement media node attributes for resource ID, display size, alignment/wrap, name, name font, and name size; keep runtime URL/status out of persistence.
4. Implement Readonly/Interactive media renderers backed by the injected resolver and resource state machine.
5. Run focused tests and build; expect default media content to parse/render without Core.
6. Commit: `feat: add default richtext and media capabilities`

### Task 7: Implement Vue 2/3 Bindings and Mode Components

**Files:**
- Create: `editor/src/vue2/Editor.vue`
- Create: `editor/src/vue2/Viewer.vue`
- Create: `editor/src/vue3/Editor.vue`
- Create: `editor/src/vue3/Viewer.vue`
- Create: `editor/src/vue2.ts`, `editor/src/vue3.ts`
- Create: `editor/tests/step3/vue-bindings.test.ts`
- Modify: `editor/config/package-contract.mjs`, `editor/rollup.config.mjs`

**Steps:**
1. Write cross-version tests for Vue 2 `value/input`, Vue 3 `modelValue/update:modelValue`, immutable value updates, Readonly no-update behavior, and Interactive answer events not changing `RichTextValue`.
2. Implement thin bindings over the same framework-neutral runtime; do not duplicate document logic by Vue version.
3. Add public exports and ensure Viewer bundles do not include editor command/history modules.
4. Run Vue fixture builds and focused tests; expect equivalent behavior across Vue 2.6/2.7/3.
5. Commit: `feat: add vue editor and viewer bindings`

### Task 8: Implement Resource Resolver, Batch Collection, and Failure Recovery

**Files:**
- Create: `editor/src/resources/collect.ts`
- Create: `editor/src/resources/resolver.ts`
- Create: `editor/src/resources/state.ts`
- Create: `editor/tests/step3/resource-resolver.test.ts`

**Steps:**
1. Write tests for collecting IDs from all `RichTextValue` locations, deduplication, host-preloaded URL maps, missing URLs, reload, and `idle/uploading/ready/error/canceled` transitions.
2. Implement pure collection over normalized value objects; do not make Editor scan the whole paper or call `findUrlById`.
3. Implement injected Resolver consumption and reload callbacks; keep temporary URLs and credentials runtime-only.
4. Run focused tests and security checks for URL schemes and log redaction.
5. Commit: `feat: add host resource resolver lifecycle`

### Task 9: Add Official TableKit Capability

**Files:**
- Create: `editor/src/capabilities/table.ts`
- Create: `editor/src/migrations/table-frame.ts`
- Create: `editor/tests/step3/table-capability.test.ts`
- Create: `editor/tests/step3/fixtures/legacy-table.json`

**Steps:**
1. Write tests for TableKit insertion, row/column operations, headers, merge/split, cell selection, copy/paste, repair, and migration from `tableFrameBoxElement`.
2. Wrap the official TableKit without suppressing its supported commands; add only business width/unit/alignment/border attribute mapping and legacy migration.
3. Run focused tests and inspect the bundle for a single table dependency graph.
4. Commit: `feat: add table capability using tablekit`

### Task 10: Add Formula, Fraction, Placeholder, and Pinyin Capabilities

**Files:**
- Create: `editor/src/capabilities/formula.ts`
- Create: `editor/src/capabilities/fraction.ts`
- Create: `editor/src/capabilities/placeholder.ts`
- Create: `editor/src/capabilities/pinyin.ts`
- Create: `editor/src/migrations/formula.ts`
- Create: `editor/tests/step3/formula-fraction.test.ts`

**Steps:**
1. Write tests for canonical formula value/size, legacy `<latex>` migration, simple fraction structure, reusable text styles inside fraction content, placeholder insertion, and pinyin insertion.
2. Implement formula and fraction as separate capabilities; do not convert ordinary-font fractions into mathematical-font LaTeX.
3. Run migration and round-trip tests; record unsupported legacy cases as diagnostics rather than silent success.
4. Commit: `feat: add formula fraction and inline text capabilities`

### Task 11: Implement `@liyun-fe/editor/blank` with Optional Core Context

**Files:**
- Create: `editor/src/blank/index.ts`
- Create: `editor/src/blank/schema.ts`
- Create: `editor/src/blank/migration.ts`
- Create: `editor/src/blank/editor-renderer.ts`
- Create: `editor/src/blank/readonly-renderer.ts`
- Create: `editor/src/blank/interactive-renderer.ts`
- Create: `editor/tests/step3/blank-capability.test.ts`
- Modify: `editor/package.json`, `editor/config/package-contract.mjs`

**Steps:**
1. Write RED tests for blank node import/export, six normalized constraint categories, Editor insertion/configuration, Readonly rendering, Interactive Core answer/diagnostic flow, missing Core failure, and no duplicate answer state.
2. Implement the blank capability as one static descriptor with multiple renderers; use an injected Core context and optional peer declaration, with no top-level hard import that breaks ordinary Editor use.
3. Ensure `blankId` is the only rendering/answer anchor and `RichTextValue` never receives answer data.
4. Run focused tests with a real `@liyun-fe/wj-core` tarball and without Core; expect ordinary Editor to load and blank creation to fail closed when Core is absent.
5. Commit: `feat: add core-backed blank capability`

### Task 12: Integrate `wj-ui` and Remove Duplicate Fill Rendering

**Files:**
- Modify: `wj-ui/src/components/QuestionShell.vue`
- Modify: `wj-ui/src/index.ts`, `wj-ui/src/shell.ts`
- Create: `wj-ui/tests/step3/blank-integration.test.ts`
- Modify: `wj-ui/package.json`, `wj-ui/config/package-contract.mjs`

**Steps:**
1. Write tests proving `wj-ui` composes Editor + blank + Core context and does not contain a second blank Schema, validator, or Viewer implementation.
2. Add the thin question-shell integration and preserve product-level question layout/Coding flow outside Editor.
3. Run the three Vue consumer fixtures with real editor/core/ui tarballs; inspect dependency graph for one Core runtime.
4. Commit: `feat: integrate blank capability into wj-ui`

### Task 13: Add Legacy RichTextValue Migration and Object-Level Resource Compatibility

**Files:**
- Create: `editor/src/migrations/richtext-value.ts`
- Create: `editor/src/migrations/legacy-html.ts`
- Create: `editor/tests/step3/legacy-migration.test.ts`
- Create: `editor/tests/step3/fixtures/legacy-richtext-value.json`

**Steps:**
1. Write tests for `text/html/resourceList/imgList/isHtml`, four historical HTML channels, resource IDs in inline HTML and attachments, and unsupported content normalization.
2. Implement one-way Legacy Adapter into the new object model; preserve extension metadata where the normalized object contract permits it.
3. Ensure save/new output uses only the current serializer and never emits an old-format export mode.
4. Commit: `feat: migrate legacy richtext values`

### Task 14: Finalize Package Exports, API Baselines, and Documentation

**Files:**
- Modify: `editor/package.json`, `editor/api-baseline.json`, `editor/README.md`
- Modify: `editor/config/package-contract.mjs`, `editor/config/dependency-policy.mjs`
- Modify: `editor/rollup.config.mjs`
- Create: `editor/src/table.ts`, `editor/src/formula.ts`, `editor/src/fraction.ts`, `editor/src/blank.ts`, `editor/src/media.ts`

**Steps:**
1. Write export-contract tests for root, Vue 2/3, table, formula, fraction, media, attachments, and blank entries; reject internal source paths.
2. Add explicit subpath exports with one consistent capability descriptor contract; keep ordinary user registration as explicit imports plus `capabilities` array.
3. Update API baseline only after public API review; run publint, dependency policy, license and bundle graph checks.
4. Commit: `docs: finalize richtext public exports`

### Task 15: Run Full Consumer, Security, and Release Verification

**Files:**
- Modify: `editor/scripts/verify.mjs`, `editor/scripts/package-smoke.mjs`
- Modify: `wj-ui/scripts/run-consumer-fixtures.mjs`, `wj-ui/scripts/check-cross-package-contract.mjs`
- Create: `editor/tests/step3/security-payloads.test.ts`
- Create: `editor/tests/step3/verification-report.json`

**Steps:**
1. Run clean `npm ci` and `npm run verify` in `editor`, then build/pack real tarballs.
2. Install tarballs into Vue 2.6/webpack 4, Vue 2.7/webpack 4, and Vue 3/webpack 5 fixtures; run browser smoke and blank/table/media flows.
3. Run security payloads, dependency/license audit, API baseline, declaration, sourcemap, ES2015, publint, and bundle graph checks.
4. Record pass/blocked/fail evidence. External npm scope, 2FA, remote CI, and permissions remain blocked unless independently available; never mark them pass locally.
5. Commit: `test: verify richtext editor consumer matrix`

## Handoff

After the plan is approved, execute with `sp-executing-plans` or `sp-subagent-driven-development`. Each task must preserve the listed commit boundary, run its focused tests before moving on, and stop at a failed security, compatibility, dependency, or migration gate.
