# P0S1-TASK027 治理故障注入证据

- 日期：2026-08-14
- 执行仓：wj-ui（跨仓 gate owner）
- 提交：故障机制 `7558bca`；目录登记 `2a7ef8b`；严格 TDD 证据 `e122132`；目录哈希更新 `ff09700`
- 关联实现：Core `76130b9`；Editor `ca1b7ed`；UI 发布保护 `37a3472`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 新增场景

| Regression ID | Frozen test | Injection | Expected gate |
|---|---|---|---|
| P0S1-T091-dependency-pollution | T091 | Core 增加未入 lock/policy 的 runtime dependency | `check:dependencies` 失败 |
| P0S1-T091-peer-pollution | T091 | UI Vue peer 改为未支持的 `^4.0.0` | `check:dependencies` 失败 |
| P0S1-T081-changeset-missing | T081 | 修改 Core 公共源码并删除当前 Changeset | `check:changeset` 失败 |
| P0S1-T083-release-protection | T083 | 移除 private 但不补公共 onboarding 元数据 | `release:publish` 在网络前失败 |
| P0S1-T052-source-penetration | T052 | UI 注入 `file:../wj-core` | `check:foundation` 失败 |
| P0S1-T062-skip-bypass | T062 | 新增 `test.skip` 的必需测试 | `check:regressions` 失败 |
| P0S1-T102-fake-red | T102 | 用语法错误制造失败 | 证据分类拒绝认定为断言 RED |

T102 还验证：删除目标断言、把预期放宽为通过值都不能认定为 GREEN；只有 RED 来自目标断言、GREEN 保留同一目标断言且没有 skip/focus 时，证据分类才通过。该规则检查结果，不要求红绿分成独立提交。

## 执行结果

- `npm run check:failure-injection`：pass，实际执行 15 个场景（TASK026 的 8 个 + 本任务 7 个）。
- 15 个场景均观察到预期非零退出和对应层诊断，恢复后最低层门禁均通过。
- 三个临时 clone 均使用干净 `npm ci`；执行结束后 Core、Editor、UI 三个源仓的 porcelain 状态与执行前逐字一致。
- 实际执行 ID 集合与 `regressions/catalog.json` 中归属 `check:failure-injection` 的 ID 集合完全一致，少执行、多执行或漏登记都会失败。
- `npm run check:regressions`：pass；UI 完整 `npm run verify`：pass，包含三套真实消费者。

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T052 | pass | R009 | `file:` sibling 依赖被 foundation gate 拒绝；现有 yalc 漂移与 tarball 正式验收仍同时生效 |
| P0S1-T062 | pass | R012/R016 | blocked 外部能力继续保持 blocked；skip/focus 无法绕过回归与发布门禁 |
| P0S1-T081 | pass | R016 | 公共源码变化缺失当前 diff 的 Changeset 被拒绝，恢复 Changeset 后通过 |
| P0S1-T091 | pass | R017 | TASK026 与本任务合计覆盖 lint/type/test/build/exports/declaration/pack/consumer/dependency/peer/Changeset/release protection |
| P0S1-T102 | pass | R017 | 语法/配置类假 RED、删除/放宽断言形成的假 GREEN、skip 绕过均被证据 gate 拒绝 |
