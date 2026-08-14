# P0S1-TASK018 包质量与模块图证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `92ec512`；Editor `46f9950`；UI `a5a2907`
- 环境：Windows；Node 24.19.0；npm 11.17.0；TypeScript 5.0.4/5.9.3

## 质量门禁

- 三仓 `verify` 均执行 foundation、ESLint、Prettier、typecheck、Vitest、build contract、package smoke、publint、`check:quality` 和 yalc 清单检查；UI 额外执行 Stylelint。
- `check:quality` 从真实 staging/tarball 文件清单出发，使用 `es-module-lexer@2.3.1` 解析全部发布 JS；相对 import 必须留在包内且目标存在，bare import 必须出现在正式 dependencies/peer/optional 声明中。
- 每个公开 `.d.ts` 在 `types: []` 的隔离临时工程中分别由 TypeScript 5.0.4 和 5.9.3 编译，避免父仓 `@types` 污染；临时工程结束后清理。
- 所有发布 map 均按 JSON 解析并校验 version、sources、sourcesContent 长度和内容；构建 JS/CSS 必须包含 `sourceMappingURL` 且对应 map 在 tarball 内，不允许 `d.ts.map`。
- Rollup TypeScript 插件启用 `inlineSources`，修复了 UI `dist/shell.js.map` 原先 `sourcesContent: [null]` 的问题；空业务入口的合法空 sources 数组保持允许。

## 报告摘要

| 包 | JS 节点 | 内部边 | 外部边 | 公开声明 | source map |
|---|---:|---:|---:|---:|---:|
| Core | 1 | 0 | 0 | 1 | 1 |
| Editor | 1 | 0 | 0 | 1 | 1 |
| UI | 3 | 4 | 0 | 2 | 4 |

- 三仓最终 `npm run verify`：pass。
- ignored 原始报告：各仓 `reports/package-quality.json`；yalc 报告也保留在同目录，不再被后续 `pack.mjs` 清理覆盖。
