# P0S1-TASK038 最新产物与负向样本复验证据

- 日期：2026-08-15
- 执行仓：wj-core、editor、wj-ui
- 产物来源：TASK037 三个 clean HEAD 的最新 `npm pack --json` 结果
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 最新 tarball 复验

| Command | Result | Evidence |
|---|---|---|
| Core `npm run package:smoke` | pass | 独立临时安装、Node ESM、公开声明和内部路径阻断 |
| Editor `npm run package:smoke` | pass | 独立临时安装、Node ESM、公开声明和内部路径阻断 |
| UI `npm run package:smoke` | pass | 三包 tarball 同装、UI 根/shell/style 路径、声明双版本及文件/依赖图 |
| UI `npm run fixtures:consumers` | pass，46.3s | Vue 2.6、Vue 2.7、Vue 3 各两份独立临时副本，npm ci、webpack 构建和 Playwright 渲染 |

消费者 bundle/lock 在同一 fixture 的两份副本中一致，`node_modules` 目录互不共享；源 fixture 哈希保持不变。安装版本按三个 pack 结果分别核对，不假设三包长期同版本。

## 负向样本

| Command | Result | Scope |
|---|---|---|
| UI `npm run check:process` | pass | 超时、完整进程树终止、普通/空格/非 ASCII 路径、临时目录清理 |
| UI `npm run check:cross-package` | pass | 未交付契约、源码原样复制和未公开内部路径导入被拒绝；交付后正式依赖消费通过 |
| UI `npm run check:failure-injection` | pass，155.9s | 15 个跨仓临时 clone 故障场景，逐项恢复 |

故障注入最终报告：

- format：`wj-failure-injection/v1`
- scenario count：15
- restored count：15
- `sourceStatusesPreserved: true`
- 实际 ID 集合与回归目录中 `check:failure-injection` 所属 ID 集合完全一致。

覆盖类别包括 lint、type、unit test、build、exports、声明、pack 白名单、消费者渲染、runtime dependency、Vue peer、Changeset 缺失、发布保护、源码穿透、skip 绕过和假 RED。每个故障都先观察对应非零退出和诊断，再恢复文件并重跑最低门禁；首次失败没有被重试结果覆盖。

执行结束后 Core、Editor、UI 三个源仓 `git status --short` 均为空；正式工作树、固定 fixture 和 lockfile 没有被负向样本写回。
