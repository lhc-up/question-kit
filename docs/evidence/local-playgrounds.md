# 三仓本地 Playground 验收证据

日期：2026-09-14

## 启动入口

| 仓库 | 命令 | 默认地址 |
|---|---|---|
| `wj-core` | `npm run playground` | `http://localhost:8001/playground/` |
| `editor` | `npm run playground` | `http://localhost:8002/playground/` |
| `wj-ui` | `npm run playground` | `http://localhost:8003/playground/` |

三个服务均使用 Vite 开发服务器，根路径返回 302 到 `/playground/`，页面和模块入口均返回 200。

## 构建与验证

- `wj-core`: `npm run playground:build` 通过；`npm run verify` 通过（退出码 0）。
- `editor`: `npm run playground:build` 通过；`npm run verify` 通过（退出码 0）。
- `wj-ui`: `npm run playground:build` 通过；`npm run verify` 通过（退出码 0）。
- `wj-ui` 既有 Vue 2.6/webpack 4、Vue 2.7/webpack 4、Vue 3/webpack 5 消费者 fixture 继续通过。
- Chromium 151（Playwright headless shell）真实浏览器冒烟通过：三个页面均初始化成功且无 page error；Core 完成乱序/快照操作，Editor 完成粗体/表格操作，UI 完成 blank 输入/提交操作。
- Editor Playground 已调整为单编辑器工作区：预览、重置、查看数据结构位于页面顶部；预览内容不额外套用编辑器/工具栏样式，弹窗按编辑器内容宽度并以固定间距和最大高度滚动展示。
- Editor Playground 已移除聚焦时的紫色 `box-shadow`，聚焦效果不再由 Playground 额外绘制。
- Editor 编辑区内边距已收窄为桌面端 `20px 24px 32px`，移动端 `16px 16px 24px`。
- Editor Playground 新增业务功能清单：从 `docs/04-RichText能力清单.md` 对齐 61 项，按底层基础能力（10）、Editor 编辑功能（16）、媒体与通用扩展（13）、填空与题目接缝（8）、宿主集成（6）、当前不规划（8）分组；页面一次展示一个分组，已实现项勾选，未实现/未规划项不勾选。分组名称不重复展示完成数字，统计统一放在下方汇总行。
- Editor Playground 采用两栏布局：编辑器主栏固定 `1100px`，右侧功能清单栏 `340px`；清单项保持单行显示，超长文字省略，小屏幕自动回退为上下布局。
- Editor Playground 固定在视口高度内，页面本身不出现纵向滚动条；编辑正文和右侧功能清单分别内部滚动。清单分组按钮自动换行，来源说明允许换行，功能项使用紧凑字号和行高且不产生横向滚动条。
- Editor Playground 工具栏已参考 Tiptap Simple 模板调整为白底、细分隔线、灰色图标和弱 hover/active 状态；浏览器截图和交互冒烟均通过。

## 页面覆盖

- Core：单选作答、规则显隐、乱序、快照保存/恢复、进度、诊断和事件日志。
- Editor：文本、列表、表格、公式、分式、blank、撤销/重做，以及 RichTextValue/交互状态查看。
- UI：blank adapter/bridge、输入、提交、诊断、状态和重置；真实 `QuestionShell` 的 Vue 2.6/2.7/3 挂载继续由 `fixtures:consumers` 验证。

## 发布边界

Playground 位于各仓库 `playground/`，不进入 `packageContract.files`、`consumerFiles` 或 npm tarball。三仓 Changeset 检查器已将 `playground/` 归类为开发辅助内部路径。
