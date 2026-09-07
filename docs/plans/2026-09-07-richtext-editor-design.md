# RichText/editor 设计冻结记录

> 状态：已完成逐项确认，待项目负责人进行整体冻结复核。
>
> 本记录承接 `docs/04-RichText详细设计.md` 和 `docs/04-RichText能力清单.md`。它记录已确认的设计结论，不构成实现代码或最终 TypeScript 字段签名。

## 1. 目标

建设 `@liyun-fe/editor` 通用富文本基础包，使同一份 `RichTextValue` 能被出题端编辑、只读端展示和交互端使用，覆盖 Vue 2.6、Vue 2.7、Vue 3，并保持宿主负责题目 JSON、资源服务和产品流程。

## 2. 核心边界

- `RichTextValue` 是依附在题目 JSON 中的完整对象，HTML 只是规范正文字段之一；Editor 不负责接口、数据库或题目 JSON 最终写回。
- Editor 运行时以 ProseMirror doc 为唯一可写真相，不持久化 Tiptap JSON/ProseMirror doc。
- `Editor`、`Viewer`、`Readonly`、`Interactive` 使用统一插件协议；Viewer 是轻量渲染底座，不加载完整编辑器命令。
- 只有 Editor 内容编辑更新 `RichTextValue`；Interactive 的答案变化直接交给 Core，不写回富文本对象。
- `@liyun-fe/editor/blank` 是按需填空能力，提供节点 Schema、迁移、Editor/Readonly/Interactive，并通过 optional peer/运行时上下文连接 Core；`wj-ui` 直接复用。
- 内联媒体的内容解释、配置解析和展示属于目标业务默认能力；上传、裁剪、高级编辑和附件是可选增强。
- 表格优先采用官方 `@tiptap/extension-table`/`TableKit`，不重复实现官方 Schema、命令或结构修复。
- 第三方能力采用“官方优先、默认开放、薄封装补缺口”。
- 历史 HTML 先按安全白名单过滤，再进入已注册 Schema；未识别结构交给 Tiptap 归一化，不承诺原样保留。
- 资源 ID 由宿主/整卷编排层批量收集并调用 `findUrlById(ids)`，Editor 提供纯收集工具和 Resolver 消费，不直连后端。

## 3. 能力范围与批次

完整能力清单见 `docs/04-RichText能力清单.md`，当前盘点 60 项：基础能力 26 项、默认媒体与通用扩展 13 项、填空及题目接缝 8 项、宿主能力 5 项、当前不规划项 7 项及其他清单约束项。

实现分为：

1. P0：Tiptap/ProseMirror 版本和消费者 PoC。
2. P1：值对象、基础编辑、默认媒体展示、Viewer、安全和 Vue 双绑定。
3. P2：表格、公式、分式、占位符和拼音；官方已有能力默认开放。
4. P3：媒体上传/编辑增强、附件、Resolver、失败和 reload。
5. P4：`blank` 填空能力与 Core 接缝；`wj-ui` 直接复用。

格式刷、清除格式、无序/任务列表、标题层级、语义引用块、用户超链接、删除线、代码块、水平线、协同编辑、评论和修订当前不规划，未来需重新立项。

## 4. 依赖与消费

```text
@liyun-fe/editor
├── 根入口：基础能力 + 默认媒体解析/展示
├── /table：官方 TableKit 封装
├── /formula：公式能力
├── /fraction：普通字体分式
├── /attachments：附件能力
└── /blank：填空能力，按需连接 @liyun-fe/wj-core

@liyun-fe/wj-ui
└── 正式依赖 @liyun-fe/editor 与 @liyun-fe/wj-core，复用 blank，不复制源码或另建填空 Viewer
```

在不引入异步加载且保持依赖边界清晰的前提下，使用方显式 import 能力入口，再统一传给 `createEditor({ capabilities })`。能力入口的精确导出名和 manifest 字段在实现计划阶段按 PoC 结果冻结。

## 5. 验收门禁

- Vue 2.6、Vue 2.7、Vue 3 与 webpack 4/5 真实 tarball 消费。
- Editor/Viewer/Readonly/Interactive、`blank`、table、media 的 bundle graph 和运行时隔离。
- `RichTextValue` 对象输入输出、历史 HTML 四类通道迁移和 Core `blankId` 接缝。
- 默认媒体的图片/音频/视频节点、配置、Resolver、批量预取、失败和 reload。
- 表格官方能力、历史 `tableFrameBoxElement` 迁移和业务样式。
- HTML 白名单、危险 URL、事件属性、脚本、异常嵌套和恶意资源样本。
- 依赖版本、声明、API baseline、publint、许可证和实际 tarball smoke。
- 任一安全、兼容、迁移、依赖或消费者门禁失败均按 fail-closed 处理。

## 6. 后续入口

整体冻结后，使用 `sp-writing-plans` 生成实现计划；计划应按 P0–P4 拆分为 TDD 原子任务，先写真实 RED，再实现最小行为，并在每批次完成后重新验证消费者和安全门禁。
