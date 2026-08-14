# P0S1-TASK021-TASK024 消费者夹具证据

- 日期：2026-08-14
- 执行仓：wj-ui、wj-core、editor、cross-repo
- 提交：Core `066b1f8`；Editor `09fe8e1`；UI `026ac02`
- 环境：Windows；Node 24.19.0；npm 11.17.0；Playwright 1.62.1 Chromium

## 固定夹具

| Fixture | Vue | Bundler | 源 lockfile | 隔离副本 |
|---|---:|---:|---|---:|
| `vue26-webpack4` | 2.6.14 | webpack 4.47.0 | 独立、无 tarball/workspace/link | 2 |
| `vue27-webpack4` | 2.7.16 | webpack 4.47.0 | 独立、无 tarball/workspace/link | 2 |
| `vue3-webpack5` | 3.5.41 | webpack 5.109.2 | 独立、无 tarball/workspace/link | 2 |

每套源 fixture 只锁定自身 Vue 和构建工具链。执行器先重新 pack 三个目标仓，再把三个本次 tarball 的绝对 `file:` URL 注入系统临时目录中的 manifest，生成临时 lockfile并执行 `npm ci`；源 manifest、lockfile和源码均不写回。

## 执行结果

- `npm ci --ignore-scripts --no-audit --no-fund`（wj-ui 根仓）：pass。
- `npm run verify`（wj-ui）：lint、format、typecheck、Vue 3 Vitest、build contract、三包 package smoke、publint 全部 pass。
- `npm run fixtures:consumers`：连续两次 pass；每次执行 6 个独立临时安装/构建并完成 3 个 Chromium 最小渲染。
- 每套 fixture 的两份临时副本生成相同 lockfile hash 与 bundle hash，且 `node_modules` 路径互不相同。
- Playwright 在三套页面中均观察到 `.wj-shell`、对应 Vue/webpack 文本和 `rgb(31, 35, 40)` 样式；页面无运行时异常。
- 执行前后源码 fixture 树 hash 完全一致；源目录无 `node_modules`、`dist`、动态 tarball 或临时 lockfile。
- ignored 原始摘要：`wj-ui/.artifacts/consumer-fixtures.json`。

## 已固化回归

首次 Vue 2.6 真实生产构建发现根部 webpack 4 兼容文件 `style.css` 未列入 `sideEffects`，导致显式样式 import 被 tree-shaking，Playwright 实测颜色为 `rgb(0, 0, 0)`。修复后消费者 manifest 同时标记 `./dist/style.css` 和实体 facade `./style.css`；该变化不增加公开入口，浏览器样式断言永久覆盖此场景。

Vue 2 与 webpack 4 的 EOL/弃用告警保持可见；它们是冻结兼容矩阵的已知依赖元数据，后续由 TASK019 的依赖与许可证审计集中记录，不在本任务中伪装为无告警。
