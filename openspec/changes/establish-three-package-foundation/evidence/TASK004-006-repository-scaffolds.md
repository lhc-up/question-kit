# P0S1-TASK004-TASK006 脚手架证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：working-tree
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 公共基线

- 三仓均存在 `src/`、`tests/`、`fixtures/`、manifest、独立 lockfile、tsconfig、Rollup 配置、README 和 CHANGELOG。
- 三仓 `.nvmrc` 为 `24.19.0`，`packageManager` 为 `npm@11.17.0`，Node engines 为 `>=24.19.0 <25`。
- 三仓均提供 `lint`、`typecheck`、`test`、`test:watch`、`build`、`verify`，另提供阻断式 `format:check`。
- README 和 CHANGELOG 只描述当前工程基线；Core/Editor 明确无业务 API，UI 只描述已冻结的 shell 工程接缝。

## npm ci 与 lockfile

| 仓库 | 状态 | npm ci 后 lockfile SHA-256 |
|---|---|---|
| wj-core | pass | `20C6ADA76013FDCBC86AD3335506C893B15FB4E2D599DB0938F9F413D2471CE7` |
| editor | pass | `199B460F54FDF787FF575440B0A1EE972E2F2AFB1B48E39B24A8D1833DFDE40E` |
| wj-ui | pass | `31FD392D4C5CC0EF0FAE0D12B1C3944F98C7B206913EDED8C6447D81652C44E9` |

每仓均在计算哈希后执行 `npm ci --ignore-scripts --no-audit --no-fund`，执行后哈希保持不变。

## 基础 verify

| 仓库 | lint/format/typecheck | test | build |
|---|---|---|---|
| wj-core | pass | 1/1 pass | pass，ESM 空业务入口 |
| editor | pass | 1/1 pass | pass，ESM 空内核入口 |
| wj-ui | pass | 1/1 pass，Vue 3 + VTU2 | pass，SFC facade + CSS |

当前 verify 尚未包含后续 staging pack、publint、声明双版本、package smoke 和联合消费者门禁，因此这些结果只关闭脚手架任务，不提前关闭完整门禁任务。
