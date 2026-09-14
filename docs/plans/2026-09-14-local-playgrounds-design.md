# 三仓本地 Playground 设计

日期：2026-09-14

## 目标

为 `wj-core`、`editor`、`wj-ui` 三个独立仓库各提供一个本地可启动的 playground，方便开发者在真实浏览器中预览效果、操作关键链路并进行人工验证；playground 不进入正式 npm 包，也不改变生产 API。

## 方案

每个仓库新增独立 `playground/` 应用和两个脚本：

- `npm run playground`：启动本地开发服务器，默认端口分别为 4171、4172、4173，支持 `PLAYGROUND_PORT` 覆盖。
- `npm run playground:build`：构建静态预览产物，用于验证入口和资源完整性。

三个 playground 使用最小 Vite 配置，依赖只放在各自仓库的开发依赖中。启动时消费本仓库最新 `dist`；跨仓 UI playground 通过 `WJ_CORE_ROOT`、`WJ_EDITOR_ROOT` 指向本地包目录，并在启动前生成或复用对应 tarball/构建产物。

## 页面职责

### wj-core

原生 HTML/TypeScript 页面，展示试卷加载、题目树、单选作答、规则显隐、乱序、快照恢复和诊断结果。Core 无 UI，因此结果区使用结构化 JSON、状态卡和事件日志呈现。

### editor

Vue 3 页面，演示默认文本、媒体、表格、公式、分式、附件、blank，以及 Editor、Viewer、Readonly、Interactive 四种模式。页面提供能力开关、编辑操作、资源状态、`RichTextValue` 和交互诊断查看。

### wj-ui

Vue 3 页面，使用真实 `QuestionShell`，联调本地 `wj-core` 和 `@liyun-fe/editor`。页面展示 blank 输入、答案提交、诊断列表、shell 状态和当前值，并提供重置场景按钮。

## 约束

- playground 目录不加入 `packageContract.files`、`consumerFiles` 或 npm tarball。
- 不复制生产业务逻辑；页面只调用公开入口和已构建产物。
- 示例数据必须来自仓库 fixtures 或明确的最小真实场景，不使用 Lorem ipsum 等占位内容。
- 每个 playground 至少有一个可操作主链路和一个可观察结果；构建命令必须可在 clean install 后执行。
- 现有 Vue 2.6/2.7/3 consumer fixture 继续作为兼容性验收，不被 playground 替代。

## 验收

三仓分别执行 `npm run playground:build`，再执行 `npm run playground` 并在浏览器中完成主链路人工验证；同时运行各仓库既有 `npm run verify`，确保 playground 不污染发布门禁。
