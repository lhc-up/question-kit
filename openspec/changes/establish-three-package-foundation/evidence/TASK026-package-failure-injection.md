# P0S1-TASK026 包门禁故障注入证据

- 日期：2026-08-14
- 执行仓：cross-repo（编排入口位于 wj-ui）
- 提交：Core `2a7230c`；Editor `60d179a`；UI `e189a93`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 编排边界

- `npm run check:failure-injection` 从三个源仓执行本地 `git clone --no-hardlinks`，在系统临时目录形成独立 Git 副本；每个副本只用自身 lockfile 执行一次 `npm ci`。
- 每个场景通过 `withAddedFile` 或 `withChangedFile` 注入故障，并在 `finally` 删除或恢复原文件；随后重跑对应最小门禁，只有“预期失败 + 恢复通过”同时成立才记录 `restored: true`。
- 执行前后分别读取三个源仓 `git status --porcelain` 并做逐字比较；最终报告为 `sourceStatusesPreserved: true`。临时三仓无论成功或失败都在外层 `finally` 清理。

## 场景结果

| 场景 | 注入 | 预期门禁 | 观察结果 | 恢复 |
|---|---|---|---|---|
| P0S1-T047-lint | Core 新增未使用变量 | 完整 verify 定位 lint | exit 1，输出 `verify stage lint failed` | Core 完整 verify 通过 |
| P0S1-T048-type | Core 将 number 赋给 string | typecheck | exit 2，TS2322 | typecheck 通过 |
| P0S1-T048-test | Editor 新增失败 Vitest | test | exit 1，定位 `injected failure` | test 通过 |
| P0S1-T048-build | Core 构建入口改为缺失文件 | build | exit 1，Rollup `UNRESOLVED_ENTRY` | build 通过 |
| P0S1-T049-exports | Core JS export 指向缺失文件 | package smoke | exit 1，入口契约断言失败 | package smoke 通过 |
| P0S1-T049-declaration | Core types 指向缺失声明 | package smoke | exit 1，声明入口断言失败 | package smoke 通过 |
| P0S1-T049-pack | Core consumerFiles 非法加入 tests | pack | exit 1，文件清单漂移断言失败 | pack 通过 |
| P0S1-T050-consumer-render | Vue 2.6 fixture 渲染错误文本 | 联合 fixture | exit 1，定位 `vue26-webpack4` 渲染值 | 三套联合 fixture 全部通过 |

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T047 | pass | R013/R017 | lint 故障由完整 verify 阻断，恢复后完整 verify 通过，源仓状态不变 |
| P0S1-T048 | pass | R003/R013 | 类型、单测、构建三个最小门禁分别失败并恢复 |
| P0S1-T049 | pass | R004/R007 | JS exports、声明目标和 pack 白名单分别被 package/pack 门禁阻断并恢复 |
| P0S1-T050 | pass | R009 | Vue 2.6 渲染故障由联合 fixture 定位，恢复后全矩阵通过 |
| P0S1-T091 | pending | R017 | 本任务的 lint/type/test/build/exports/declaration/pack/consumer 子集通过；依赖/peer、Changeset、发布保护子集由 TASK027 继续 |

- UI 新脚本自身 `lint`、`format:check`、`typecheck`：pass。
- UI 完整 `npm run verify`：pass，含 package smoke 和三套联合 fixture。
- ignored 原始报告：UI `reports/failure-injection.json`。
