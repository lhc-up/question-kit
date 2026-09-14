# Local Playgrounds Implementation Plan

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** Add an independently runnable browser playground to `wj-core`, `editor`, and `wj-ui` for local preview and manual validation.

**Architecture:** Each repository owns a small Vite application under `playground/` and exposes `playground` and `playground:build` scripts. Core uses a framework-neutral page, Editor uses Vue 3 bindings and capability controls, and UI uses the real QuestionShell with local Core/Editor package artifacts. Playground files remain development-only and are excluded from package contracts.

**Tech Stack:** TypeScript/JavaScript, Vite, Vue 3, existing package build outputs, Vitest where focused tests are practical, Chromium for manual validation.

---

### Task 1: Core playground shell and observable runtime scenarios

**Files:**
- Create: `wj-core/playground/index.html`
- Create: `wj-core/playground/main.js`
- Create: `wj-core/playground/style.css`
- Create: `wj-core/playground/vite.config.mjs`
- Modify: `wj-core/package.json`
- Modify: `wj-core/config/dependency-policy.mjs`

**Step 1: Write the failing smoke check**

Add a Node/Vitest smoke test or script assertion that the playground entry exists, imports the built Core entry, and exposes `npm run playground` plus `npm run playground:build` scripts.

**Step 2: Run the check to verify it fails**

Run: `npm test -- --runInBand` or the focused playground smoke command from `wj-core`.

Expected: FAIL because the playground files and scripts do not exist.

**Step 3: Implement the minimal playground**

Create a Vite page with controls for loading a sample paper, selecting an answer, shuffling, removing rules, restoring a snapshot, and clearing the event log. Render paper/page/question state, validation/diagnostic output, and serialized snapshot JSON. Import only `wj-core` public APIs from the local built package.

**Step 4: Run build and smoke**

Run: `npm run build` and `npm run playground:build` in `wj-core`.

Expected: both commands exit 0 and emit a static playground bundle without modifying package files.

**Step 5: Commit**

```bash
git add wj-core/playground wj-core/package.json wj-core/config/dependency-policy.mjs
git commit -m "feat: add core local playground"
```

### Task 2: Editor playground with capability and mode inspection

**Files:**
- Create: `editor/playground/index.html`
- Create: `editor/playground/src/App.vue`
- Create: `editor/playground/src/main.ts`
- Create: `editor/playground/src/style.css`
- Create: `editor/playground/vite.config.ts`
- Create: `editor/playground/package.json`
- Modify: `editor/package.json`
- Modify: `editor/config/dependency-policy.mjs`

**Step 1: Write the failing smoke check**

Add a focused check that the Editor playground has a Vue entry, references the public Editor subpaths, and defines the two playground scripts.

**Step 2: Run the check to verify it fails**

Run the focused check from `editor`.

Expected: FAIL because the playground app is absent.

**Step 3: Implement the minimal playground**

Build a Vue 3 page with a capability checklist and mode selector. Provide buttons for text marks, ordered list/indent, table, formula, fraction, placeholder/pinyin, attachment, blank input, undo/redo, and reset. Show rendered editor/viewer output plus live `RichTextValue`, resource state, interaction state, and diagnostics. Use public package exports and a host-injected in-memory resolver/upload implementation.

**Step 4: Run tests and build**

Run: `npm run typecheck`, `npm run build`, and `npm run playground:build` in `editor`.

Expected: all commands exit 0; playground assets stay outside the package contract.

**Step 5: Commit**

```bash
git add editor/playground editor/package.json editor/config/dependency-policy.mjs
git commit -m "feat: add editor local playground"
```

### Task 3: wj-ui playground for Core/Editor blank integration

**Files:**
- Create: `wj-ui/playground/index.html`
- Create: `wj-ui/playground/src/App.vue`
- Create: `wj-ui/playground/src/main.ts`
- Create: `wj-ui/playground/src/style.css`
- Create: `wj-ui/playground/vite.config.ts`
- Create: `wj-ui/playground/package.json`
- Modify: `wj-ui/package.json`
- Modify: `wj-ui/config/dependency-policy.mjs`

**Step 1: Write the failing smoke check**

Add a focused check that the UI playground imports `QuestionShell`, constructs the blank adapter/bridge, and has a build script.

**Step 2: Run the check to verify it fails**

Run the focused check from `wj-ui`.

Expected: FAIL because the playground app is absent.

**Step 3: Implement the minimal playground**

Create a Vue-compatible local page that exercises the same public blank adapter/bridge contract used by `QuestionShell`, and exposes reset, input, submit, and diagnostics actions. Display `data-blank-ready`, answer state, diagnostic messages, and shell state. The real Vue `QuestionShell` mount remains covered by the existing cross-version consumer fixtures; this zero-dependency page must stay browser-runnable without parsing `.vue` files.

**Step 4: Run tests and build**

Run: `npm run typecheck`, `npm run build`, and `npm run playground:build` in `wj-ui`, then run the existing `npm run fixtures:consumers`.

Expected: all commands exit 0; existing Vue 2.6/2.7/3 consumer fixtures remain passing.

**Step 5: Commit**

```bash
git add wj-ui/playground wj-ui/package.json wj-ui/config/dependency-policy.mjs
git commit -m "feat: add ui local playground"
```

### Task 4: Cross-repository documentation and release exclusion checks

**Files:**
- Modify: `docs/00-当前进度.md`
- Create: `docs/evidence/local-playgrounds.md`
- Modify: `editor/config/package-contract.mjs`
- Modify: `wj-core/config/package-contract.mjs`
- Modify: `wj-ui/config/package-contract.mjs`
- Modify: each package release/package verification script only if a focused regression proves playground leakage

**Step 1: Add regression assertions**

Assert that `playground/` is absent from every staged tarball and package file set, while the `playground:build` output exists locally.

**Step 2: Run the regression red/green cycle**

Run each package's package check before and after the assertion update.

**Step 3: Record manual verification instructions**

Document the three commands, default ports, primary scenarios, browser expectation, and known external-package prerequisites.

**Step 4: Run final verification**

Run `npm run verify` in all three repositories, plus each `npm run playground:build` and the existing UI consumer fixture matrix.

**Step 5: Commit**

```bash
git add docs/00-当前进度.md docs/evidence/local-playgrounds.md editor wj-core wj-ui
git commit -m "docs: record local playground verification"
```

## Execution Handoff

Implement tasks in order with `sp-executing-plans`, using TDD for each focused smoke check. Stop if a playground requires undocumented public API or if any package verification reports playground leakage.
