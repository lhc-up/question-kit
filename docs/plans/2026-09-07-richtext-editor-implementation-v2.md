# RichText/editor Implementation Plan

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** Build the Editor foundation first, then implement each approved RichText capability as an independently tested task group.

**Architecture:** Part A establishes the framework-neutral runtime, value contract, plugin protocol, security boundary, Vue adapters, resource protocol, and consumer verification harness. Part B consumes that foundation and implements the capability inventory one group at a time; each capability owns its schema/commands/renderers/migration and has a separate RED-to-green gate. `@liyun-fe/editor/blank` is the only capability that connects to Core, while `wj-ui` reuses it.

**Tech Stack:** TypeScript, Tiptap/ProseMirror, Vue 2.6/2.7/3, Rollup, Vitest, official `@tiptap/extension-table`/TableKit, webpack 4/5 tarball fixtures, host-injected ResourceResolver.

---

## Global Rules

- Follow TDD for every task: write RED, run RED, implement the smallest behavior, run green, then record evidence.
- Do not persist ProseMirror/Tiptap JSON, answers, temporary resource URLs, tokens, or runtime status in `RichTextValue`.
- No direct HTTP/authentication code, remote plugin loading, `eval`, or general raw `innerHTML`/`v-html` rendering.
- Capability imports are explicit and use one registration shape: `createEditor({ capabilities: [...] })`.
- A task is not complete until its focused tests, package typecheck/build, and relevant tarball consumer checks pass.
- Existing `sources/` code is evidence only; do not modify it as the implementation target.

## Part A: Editor Foundation

Part A must finish before any Part B capability task starts.

### Foundation Task F1: Step 3 Traceability and RED Harness

**Files:**
- Create: `editor/tests/step3/traceability.json`
- Create: `editor/tests/step3/value-object.red.test.ts`
- Create: `editor/tests/step3/capability-registry.red.test.ts`
- Modify: `editor/tests/public-api.test.ts`, `editor/scripts/verify.mjs`

**Steps:**
1. Map the approved requirements and inventory IDs to executable Step 3 tests.
2. Write RED tests proving the current empty export cannot satisfy value or capability behavior.
3. Run `npm test` in `editor`; record expected behavior failures and reject syntax/configuration failures.
4. Add traceability verification and commit `test: establish richtext step3 red harness`.

### Foundation Task F2: Tiptap/ProseMirror and Consumer PoC

**Files:**
- Modify: `editor/package.json`, `editor/package-lock.json`, `editor/rollup.config.mjs`, `editor/config/dependency-policy.mjs`
- Create: `editor/poc/vue26-webpack4/`, `editor/poc/vue27-webpack4/`, `editor/poc/vue3-webpack5/`
- Create: `editor/tests/step3/tiptap-compatibility.red.test.ts`

**Steps:**
1. Test candidate Tiptap and Vue binding versions in all required consumer combinations.
2. Verify one ProseMirror runtime, Vue 2.6/2.7/3 mounting, webpack 4/5 builds, and ESM tarball loading.
3. Freeze only the passing version line and record failures/decisions in `docs/04-RichText能力清单.md` evidence.
4. Run all PoC builds and commit `build: freeze richtext compatibility line`.

### Foundation Task F3: Public Value and Capability Contracts

**Files:**
- Create: `editor/src/value/types.ts`, `editor/src/value/factory.ts`
- Create: `editor/src/resources/types.ts`
- Create: `editor/src/capabilities/types.ts`
- Create: `editor/tests/step3/value-types.test.ts`

**Steps:**
1. Test immutable `RichTextValue` cloning, HTML/text derivation, attachment objects, resource references, and forbidden runtime fields.
2. Define `RichTextValue`, `EditorValue`, diagnostics, ResourceRef, capability descriptor, and mode types.
3. Implement pure factories/guards without mutating host objects.
4. Run focused tests and `npm run typecheck`; commit `feat: define editor value contracts`.

### Foundation Task F4: Runtime, Viewer Modes, and Plugin Protocol

**Files:**
- Create: `editor/src/runtime/editor.ts`, `editor/src/runtime/viewer.ts`
- Create: `editor/src/runtime/registry.ts`, `editor/src/runtime/diagnostics.ts`
- Create: `editor/src/index.ts`
- Create: `editor/tests/step3/runtime.test.ts`, `editor/tests/step3/plugin-protocol.test.ts`

**Steps:**
1. Test creation of Editor/Viewer/Readonly/Interactive modes, static registration, duplicate IDs, version conflicts, and disposal.
2. Implement the framework-neutral runtime and create-time capability validation.
3. Ensure root imports have no Core or question-specific imports.
4. Run module graph and focused tests; commit `feat: add editor runtime plugin protocol`.

### Foundation Task F5: HTML Security, Parser, Serializer

**Files:**
- Create: `editor/src/html/sanitize.ts`, `editor/src/html/parse.ts`, `editor/src/html/serialize.ts`
- Create: `editor/tests/step3/html-security.test.ts`, `editor/tests/step3/html-roundtrip.test.ts`

**Steps:**
1. Write RED tests for scripts, event attributes, dangerous URL schemes, unsafe styles, oversized input, and malformed nesting.
2. Implement global allowlists before registered Schema parsing; retain standard Tiptap normalization for unsupported structures.
3. Serialize from the ProseMirror doc into a complete object, never from arbitrary DOM injection.
4. Run malicious payload tests and commit `feat: add richtext html security boundary`.

### Foundation Task F6: Vue Bindings and Mode Components

**Files:**
- Create: `editor/src/vue2/Editor.vue`, `editor/src/vue2/Viewer.vue`, `editor/src/vue2.ts`
- Create: `editor/src/vue3/Editor.vue`, `editor/src/vue3/Viewer.vue`, `editor/src/vue3.ts`
- Create: `editor/tests/step3/vue-bindings.test.ts`

**Steps:**
1. Test Vue 2 `value/input`, Vue 3 `modelValue/update:modelValue`, immutable updates, Readonly no-update, and Interactive non-model answer events.
2. Implement thin bindings over one runtime; do not duplicate document logic.
3. Run the three Vue fixtures and commit `feat: add vue2 vue3 editor bindings`.

### Foundation Task F7: Resource Resolver and Batch Collection

**Files:**
- Create: `editor/src/resources/collect.ts`, `editor/src/resources/resolver.ts`, `editor/src/resources/state.ts`
- Create: `editor/tests/step3/resource-resolver.test.ts`

**Steps:**
1. Test collecting and deduplicating resource IDs from RichTextValue content and attachments.
2. Implement host Resolver consumption, `idle/uploading/ready/error/canceled`, reload callbacks, and no direct `findUrlById` calls.
3. Test preloaded URL maps and missing-resource behavior; commit `feat: add host resource resolver foundation`.

### Foundation Task F8: Foundation Package Exports and Smoke Gates

**Files:**
- Modify: `editor/package.json`, `editor/config/package-contract.mjs`, `editor/rollup.config.mjs`
- Modify: `editor/scripts/package-smoke.mjs`, `editor/scripts/check-build.mjs`
- Create: `editor/tests/step3/foundation-smoke.test.ts`

**Steps:**
1. Export only root, Vue bindings, and the capability registration types needed by Part B.
2. Add tarball smoke for create/dispose, value round-trip, and Viewer without optional capabilities.
3. Run `npm ci`, `npm run build`, `npm run verify`, and package smoke; commit `build: gate editor foundation package`.

### Foundation Task F9: Foundation Gate Review

**Files:**
- Create: `editor/tests/step3/foundation-gate.test.ts`
- Create: `docs/evidence/richtext-foundation-gate.md`

**Steps:**
1. Verify all F1–F8 evidence, clean installs, API baseline, declaration output, sourcemaps, and no Core import from root/Viewer.
2. Record any blocked external release prerequisites without marking them pass.
3. Stop Part B if any foundation gate fails; commit `docs: record richtext foundation gate`.

## Part B: Capability Implementation

Each capability task below starts only after Part A passes. The task owns its inventory IDs, tests, migration fixtures, exports, and evidence.

### Capability Task C1: Default Text and Paragraph Capability

**Inventory:** `RT-B011–RT-B025` except media rows.

**Files:** `editor/src/extensions/default.ts`, `editor/src/extensions/text-style.ts`, `editor/tests/step3/default-text.test.ts`.

**Steps:** RED for paragraphs, breaks, font/size/color/background, bold/italic/underline/emphasis/sub/sup, alignment/indent, ordered list, undo/redo, clipboard, placeholder, and plain-text mode; implement; run focused tests; update capability evidence; commit `feat: implement default text capability`.

### Capability Task C2: Default Inline Media Capability

**Inventory:** `RT-X006`, `RT-X008–RT-X011`, `RT-X013`.

**Files:** `editor/src/extensions/media.ts`, `editor/src/renderers/media.ts`, `editor/tests/step3/media-default.test.ts`.

**Steps:** RED for image/audio/video nodes, persisted display attributes, Viewer/Interactive rendering, resolver lookup, and runtime failure states; implement default content interpretation and rendering; verify media is usable without Core; commit `feat: implement default inline media capability`.

### Capability Task C3: Official TableKit Capability

**Inventory:** `RT-X003`.

**Files:** `editor/src/capabilities/table.ts`, `editor/src/migrations/table-frame.ts`, `editor/tests/step3/table-capability.test.ts`, `editor/tests/step3/fixtures/legacy-table.json`.

**Steps:** RED for official TableKit insertion, row/column operations, headers, merge/split, selection, copy/paste, repair, and legacy migration; thin-wrap TableKit; run tarball and bundle checks; commit `feat: add table capability with tablekit`.

### Capability Task C4: Formula Capability

**Inventory:** `RT-X004`.

**Files:** `editor/src/capabilities/formula.ts`, `editor/src/migrations/formula.ts`, `editor/tests/step3/formula.test.ts`, `editor/tests/step3/fixtures/legacy-formula.json`.

**Steps:** RED for canonical formula value, math-font rendering, edit command, `<latex>` migration, and unsupported-case diagnostics; implement; run security and round-trip tests; commit `feat: add formula capability`.

### Capability Task C5: Fraction Capability

**Inventory:** `RT-X005`.

**Files:** `editor/src/capabilities/fraction.ts`, `editor/tests/step3/fraction.test.ts`.

**Steps:** RED for simple numerator/rule/denominator structure and reuse of ordinary editor styles; implement without converting to LaTeX or math font; run round-trip tests; commit `feat: add ordinary-font fraction capability`.

### Capability Task C6: Placeholder and Pinyin Capabilities

**Inventory:** `RT-X001–RT-X002`.

**Files:** `editor/src/capabilities/placeholder.ts`, `editor/src/capabilities/pinyin.ts`, `editor/tests/step3/placeholder-pinyin.test.ts`.

**Steps:** RED for insertion, deletion, cursor behavior, pinyin character insertion, and serialization; implement; run Vue editor tests; commit `feat: add placeholder and pinyin capabilities`.

### Capability Task C7: Attachment Capability

**Inventory:** `RT-X012`.

**Files:** `editor/src/capabilities/attachments.ts`, `editor/src/renderers/attachments.ts`, `editor/tests/step3/attachments.test.ts`.

**Steps:** RED for object-level attachment list, add/edit/remove/align metadata, resolver display, disabled capability behavior, and no-body-node invariant; implement as an explicit optional capability; commit `feat: add attachment capability`.

### Capability Task C8: Core-Backed Blank Capability

**Inventory:** `RT-Q001–RT-Q007`.

**Files:** `editor/src/blank/index.ts`, `editor/src/blank/schema.ts`, `editor/src/blank/migration.ts`, `editor/src/blank/editor-renderer.ts`, `editor/src/blank/readonly-renderer.ts`, `editor/src/blank/interactive-renderer.ts`, `editor/tests/step3/blank-capability.test.ts`.

**Steps:** RED for blank node import/export, six normalized constraints, Editor authoring, Readonly output, Interactive Core answer/diagnostic flow, missing Core failure, and no duplicate answer state; implement the single registered `blank` descriptor with optional Core context; run with and without a real Core tarball; commit `feat: add core-backed blank capability`.

### Capability Task C9: `wj-ui` Reuse and Coding Integration

**Inventory:** `RT-Q008` and `wj-ui` integration obligations.

**Files:** `wj-ui/src/components/QuestionShell.vue`, `wj-ui/src/index.ts`, `wj-ui/src/shell.ts`, `wj-ui/tests/step3/blank-integration.test.ts`.

**Steps:** RED proving `wj-ui` consumes Editor blank + Core without a second blank Schema/validator; implement thin shell/Coding integration; run Vue 2.6/2.7/3 tarball fixtures; commit `feat: reuse editor blank in wj-ui`.

### Capability Task C10: Capability-Specific Legacy Migration

**Inventory:** `RT-B003–RT-B007`, historical media/table/formula/fill channels.

**Files:** `editor/src/migrations/richtext-value.ts`, `editor/src/migrations/legacy-html.ts`, `editor/tests/step3/legacy-migration.test.ts`, `editor/tests/step3/fixtures/legacy-richtext-value.json`.

**Steps:** RED for `text/html/resourceList/imgList/isHtml`, four historical HTML channels, object-level resource IDs, and unsupported-content normalization; implement one-way adapter composition from each capability; run migration reports and no-old-export checks; commit `feat: add richtext legacy migration pipeline`.

### Capability Task C11: Capability Exports and API Baselines

**Inventory:** `RT-B008–RT-B010`, `RT-H005`.

**Files:** `editor/package.json`, `editor/api-baseline.json`, `editor/config/package-contract.mjs`, `editor/README.md`, `editor/tests/step3/export-contract.test.ts`.

**Steps:** RED for root, Vue, table, formula, fraction, attachments, media, and blank exports; add explicit subpaths using one capability descriptor shape; reject internal paths; update API baseline after review; run publint/dependency/license checks; commit `docs: finalize richtext capability exports`.

### Capability Task C12: Full Consumer and Security Gate

**Inventory:** all implemented Part B rows.

**Files:** `editor/scripts/verify.mjs`, `editor/scripts/package-smoke.mjs`, `wj-ui/scripts/run-consumer-fixtures.mjs`, `editor/tests/step3/security-payloads.test.ts`, `editor/tests/step3/verification-report.json`.

**Steps:** Run clean installs, build and pack; consume real tarballs in Vue 2.6/webpack 4, Vue 2.7/webpack 4, Vue 3/webpack 5; run media/table/formula/fraction/attachment/blank flows; run security payloads, bundle graphs, declarations, sourcemaps, ES2015, API, dependency and license checks; record pass/blocked/fail evidence; commit `test: verify richtext capability matrix`.

## Completion Gate

The Editor implementation is not complete until Part A and every current-required Part B capability pass their focused tests and the final consumer/security gate. Capabilities explicitly marked current-not-planned remain absent and require a new design decision before implementation.

## Execution Handoff

Use `sp-executing-plans` for batch execution with checkpoints, or `sp-subagent-driven-development` for one fresh implementation agent per task plus review. Do not start Part B while Foundation Task F9 is incomplete.
