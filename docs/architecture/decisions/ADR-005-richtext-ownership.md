# ADR-005 富文本真源与边界

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：architecture/richtext-ownership
>
> 来源：`docs/archive/legacy-documents/02-重构决策.md`

## 原文条目

**做通用组件**——覆盖当前业务 + 为后续扩展留边界。沿途每个技术点逐一确认，**必要时推翻现有选型重选**（本轮的 D-021 富文本换内核即为一例）。
| **D-021** | **B1 富文本 = 本期直接换 headless 内核**（TipTap / ProseMirror 系） | ✅ 已定 | F-047（iframe）；F-048（formula 3.7M vendored）；F-032（公式格式） | **消解**：iframe × CSS 变量冲突、3.7M vendored mathquill（含 1.5M 三格式 Symbola 字体、eot 是 IE8 遗留）、四份拷贝漂移、`.editor.css` 特殊编译链路。<br>**新增硬活**：存量 HTML **四类数据通道**双向兼容（`inputFrameBoxElement` 填空 / `scoreFrameBoxElement` 分数 / `tableFrameBoxElement` 富文本内嵌表格 / `rich-html-resource` 资源，F-031）；公式引擎重选 + `<latex value fontsize>` 格式迁移（现 `decodeLatex` 无对称 encode，含 `"` 或 `&` 的公式可能已在坏，F-032）。<br>**新架构问题（留 03）**：core 的 `StemModel+blanks` 与 ProseMirror schema **谁是真源** |
| **D-091** | ✅ **方向已定**（2026-07-22）：题干富文本**按关注点分权**——呈现真源 = ProseMirror doc（ui）、逻辑真源 = core StemModel、经 **HTML + blankId** 桥接；HTML→StemModel 抽取在 ui/adapter 侧（core 守零 DOM）。全格式样本已具备，精确 schema 待 DD-ENG-05/DD-UI-03 验证。详见 `03-架构设计-core.md` §9.1 | 由 D-021 引出 |
| 富文本"可能留在 L2 外壳里" | → | **整体换 headless 内核**（D-021） |
| **富文本换内核牵一发** | 四类数据通道的存量 HTML 双向兼容 + 公式格式迁移（D-021） |
  - **踩坑记录**：任何分支 diff 必须 `':(exclude)*/formula/*'`——vendored 的 `mathquill.js` 单文件就制造 5085+/5091- 的假差异（guangxi 的"1.5 万行分叉"里大半是它）。这也为 D-021（换 headless 内核）再添一条理由。
  - **交互题架构澄清**（F-078）：admin 的交互题**是一层壳**，真内容是 zip 包（出题上传 / 作答下载 / **在 iframe 中打开**）。⇒ 库只管壳（题目属性 + zip 引用 + iframe 承载 + 答案/进度/提交），不管 zip 内部。**这是系统里第二处 iframe**——第一处（富文本编辑器）已由 D-021 消除，这一处**无法也不应消除**（第三方内容需隔离）。
  - **交互题定性**（F-078）：壳 + zip + iframe，库只管壳。**这是系统里第二处 iframe**，且**无法消除**（第三方内容需隔离）——与第一处（富文本编辑器，已由 D-021 消除）性质不同。
