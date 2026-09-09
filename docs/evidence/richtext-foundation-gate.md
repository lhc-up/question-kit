# RichText Editor Foundation Gate

日期：2026-09-09  
分支：`feature-richtext-editor`（`editor/.worktrees/feature-richtext-editor/editor`）

## 结论

Part A（F1–F8）实现门禁通过，基础包可以进入能力实现阶段。`npm run verify` 仍受仓库既有的 changeset 发布前置检查阻塞；该阻塞不影响本地构建、测试和 tarball smoke，但不能标记为发布准出。

## 任务证据

| 任务 | 提交 | 结果 |
|---|---|---|
| F1 Step 3 RED/追踪 | `b40bfa8`, `3529d34` | 通过 |
| F2 Tiptap/ProseMirror 与消费者 PoC | `2d90473`, `ae4ebc8` | 通过；版本与三套 fixture 已冻结 |
| F3 值对象与能力契约 | `ed672a3`, `eb7fd0d`, `f57af48` | 通过 |
| F4 Runtime/Viewer/插件协议 | `91b074a` | 通过 |
| F5 HTML 安全边界 | `41603f6` | 通过 |
| F6 Vue 2/3 绑定 | `b393a34` | 通过 |
| F7 资源收集、Resolver、状态 | `3375b17` | 通过 |
| F8 基础包导出与 smoke | `8f2016f` | 通过 |

## 新鲜验证证据

在 F8/F9 变更后重新执行：

- `npx vitest run`：12 个测试文件、41 个测试通过；F9 gate test 另通过 2/2。
- `npm run typecheck`：通过。
- `npm run lint`：通过。
- `npm run format:check`：通过。
- `npm run build`：通过，生成 root、Vue 2、Vue 3 三组 JS、声明和 sourcemap。
- `npm run check:build`：通过，检查三组产物、ESM 语法、source map 和 Core/UI 隔离。
- `npm run check:api`：通过，baseline 已更新为 root、`./vue2`、`./vue3` 三个公开入口。
- `npm run package:smoke`：通过，真实 tarball 可导入根入口和两个 Vue 子路径，内部 dist 路径仍被拒绝。
- `git diff --check`：通过。

## 当前边界与阻塞

- Vue SFC 目前是安全文本占位组件；实际 ProseMirror DOM 编辑/节点渲染由后续能力任务实现。
- Vue 绑定和资源内部模块的声明在 F8 已恢复纳入对应产物；未声明为公共入口的 `.vue` 源文件仍不直接发布。
- `npm run verify` 的失败来自累计 changeset 发布策略检查，涉及此前基础任务和当前分支变更；需在发布/合并前补齐 changeset，不能在本门禁中伪造为通过。
- F9 只验证 Part A，不代表 Part B（媒体、表格、公式、分式、附件、blank）已实现。
