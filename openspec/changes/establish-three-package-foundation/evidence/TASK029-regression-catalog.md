# P0S1-TASK029 持续回归目录证据

- 日期：2026-08-14
- 执行仓：wj-ui（cross-repo gate owner）
- 提交：UI `fea5272`；关联 Core `31d4742`、Editor `c89856e`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 目录与门禁

- `regressions/catalog.json` 使用 `wj-regression-catalog/v1`，当前登记 TASK026 的八个临时故障场景及 TASK028 的进程树场景，并预留下一稳定编号 `P0S1-T106`。
- 每条记录包含稳定 ID、冻结来源、需求引用、受影响仓、可执行命令、fixture、脱敏最小复现、首次失败版本、修复版本/提交、执行状态和最近执行日期。
- 合成故障的失败与恢复发生在同一 `0.0.0` 临时副本，因此两个版本字段如实相同，并用 `versionContext: temporary-injection` 说明；不伪造已发布缺陷版本。
- `check:regressions` 校验 schema、ID 唯一性、`nextId` 单调性、状态枚举、版本/修复字段和 gate 脚本存在性，同时扫描 tests/fixtures，拒绝 `only`、`skip`、`skipIf`、`todo`。
- `check:regressions` 已进入 UI 完整 verify；跨仓 `check:failure-injection` 还会比较“目录归属该 gate 的 ID 集合”与“本次实际执行结果 ID 集合”，少执行、多执行或漏登记均失败。
- 新失败登记流程写入 `regressions/README.md`：先更新冻结测试设计与追踪矩阵，再使用下一编号、补齐复现/版本字段并永久接入包内 verify 或跨包 gate。

## 执行结果

- `npm run check:regressions`：pass。
- `npm run check:failure-injection`：pass，八个登记场景与实际失败/恢复结果一一对应。
- UI `npm run verify`：pass，输出中 `test` 后执行 `check:regressions`，随后继续完整包和消费者门禁。

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T061 | pass | R012 | 机器目录强制稳定编号、来源、需求、执行仓、命令和 fixture 字段 |
| P0S1-T062 | pending | R012/R016 | 状态枚举和 skip/focus 阻断已通过；发布门禁中的 blocked/skip 防绕过待 TASK027/TASK033 完成 |
| P0S1-T063 | pass | R012 | README + `nextId: P0S1-T106` 提供追加机制，现有失败永久进入联合故障 gate |
| P0S1-T093 | pending | R012 | 本地契约/回归证据机制已通过；真实 PR 接入和执行状态待 TASK030 的 CI 配置验证 |

- ignored 原始报告：UI `reports/failure-injection.json`、`reports/process-runner.json`。
