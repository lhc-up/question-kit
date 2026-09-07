# Tiptap compatibility PoC

Status: verified for the frozen `2.27.3` dependency line.

The initial working target was Tiptap `2.11.5`, but the reproducible package and
lockfile line in this workspace resolves to `@tiptap/core`, `@tiptap/pm`,
`@tiptap/starter-kit`, and the Vue bindings at `2.27.3`. The root package,
all three fixture manifests and lockfiles, and the compatibility test assertions
are aligned to `2.27.3`.

## Matrix

| Fixture          | Vue      | Webpack   | Tiptap   | Smoke | `prosemirror-model`             |
| ---------------- | -------- | --------- | -------- | ----- | ------------------------------- |
| `vue26-webpack4` | `2.6.14` | `4.47.0`  | `2.27.3` | pass  | `1.25.11`, one resolved version |
| `vue27-webpack4` | `2.7.16` | `4.47.0`  | `2.27.3` | pass  | `1.25.11`, one resolved version |
| `vue3-webpack5`  | `3.5.22` | `5.101.3` | `2.27.3` | pass  | `1.25.11`, one resolved version |

Each smoke command was run from the existing fixture `node_modules` and completed
within the 30-second limit. Each `npm ls --all --json prosemirror-model` result
had no `problems` entries and a single resolved model version.

## Verification context

- Node: `v22.15.1` (npm `10.9.2`)
- Root `engines`: `>=24.19.0 <25`
- The PoC therefore verifies the consumer fixtures on Node 22, while the editor
  package engine range requires Node 24.19 through Node 24.x. This is recorded as
  an environment difference, not evidence that the root engine range is met.
- `npm run typecheck`: pass
- `npm run format:check`: pass
- `git diff --check`: pass
- Full `npm test` was not used as a gate; the Step 3 RED tests are expected to
  remain failing until the compatibility implementation is complete.
