# 04 RichText/editor 能力清单

> 状态：能力盘点已完成，待项目负责人整体冻结复核。本清单是 `04-RichText详细设计.md` 第 16 项的前置事实源，用于先确定能力全集、默认/扩展边界和实施批次，再设计具体 Tiptap/ProseMirror Schema。清单完整不等于一次性实现；明确排除的能力不属于当前或后续自动排期。

## 1. 盘点范围与证据限制

本轮基线取以下证据的并集：

- 管理端富文本编辑器、弹窗编辑器、公式、填空规则、媒体和附件组件；
- 答题端/预览端的富文本展示、填空交互、公式渲染、媒体播放和资源失败处理；
- 管理端真实问题样本、答题端样本及 Core Step 2 历史富文本 fixture；
- 已冻结的总体架构和 Step 2 Core 契约。

`.codegraph/` 当前存在，但对 `sources/questionnaire-admin-web-v3.0/.../richHtml.vue` 的定向查询返回了无关的 OpenSpec 归档脚本，说明旧系统源码未被当前索引正确覆盖。本清单因此以直接读取当前源码和样本为准，不把 CodeGraph 的错误结果当作证据。

关键证据：

- 旧 `RichTextValue` 事实结构为 `text/html/resourceList/imgList/isHtml`：`sources/questionnaire-admin-web-v3.0/src/libs/js/questionUtil.js:28-42`。
- 当前工具栏：`sources/questionnaire-admin-web-v3.0/src/views/question/modules/richHtml/richHtml.vue:8-176`。
- 当前对象输出：`sources/questionnaire-admin-web-v3.0/src/views/question/modules/richHtml/richHtml.vue:752-785`。
- 填空类型与规则：`sources/questionnaire-admin-web-v3.0/src/views/question/modules/setFillRules.vue:11-100,136-170,318-350`。
- 答题端填空交互：`sources/questionnaire-answer-v3.0/src/views/question/modules/richHtml/richHtmlShow.vue:24-244,246-430,548-650`。
- 真实样本可见 `font/b/i/u/sub/sup/ol/blockquote/table` 和填空节点；样本统计共读取 62 个 HTML 字段。

## 2. 分类口径

| 分类 | 含义 | 默认行为 |
|---|---|---|
| 基础能力 | 普通富文本编辑、导入导出和轻量展示不可缺少的稳定能力 | 随基础 preset 默认启用 |
| 通用扩展 | 与问卷无关、但只在部分场景需要的独立能力 | 创建实例前显式启用插件或 preset |
| 填空扩展 | 当前唯一连接 Core 的富文本能力 | 通过 `@liyun-fe/editor/blank` 显式启用 |
| 宿主能力 | 网络、鉴权、持久化和产品策略等外部职责 | 由宿主注入或编排，Editor 不内置 |
| 非当前规划 | 无当前启用证据、已被注释关闭或已明确不做的能力 | 只留排除记录，不设实施批次；未来有真实需求时重新立项 |

“基础/扩展”是产品契约分类，不等于底层是否使用 Tiptap extension。基础能力内部同样可以由多个 Tiptap Extension 实现，但对消费方表现为稳定的默认能力集合。

## 3. 富文本对象出现位置

现有业务并非只在题干使用富文本。规范对象至少要能被宿主放在以下位置，Editor 不应依赖具体字段路径：

| 位置 | 当前证据 | 约束 |
|---|---|---|
| 试卷指导语、听力脚本 | `previewQuestion/homePage.vue`、`modules/listeningScriptEdit.vue` | 非题目对象也能独立消费 |
| 题干 | 所有主要 `makeQuestion/*Question.vue` | 可含媒体和题型语义节点 |
| 普通选项、其他选项 | 单选、多选、排序、判断等 | 部分位置允许填空 |
| 提示/说明 | `tips` 在预览和答题组件中读取 | 需兼容纯文本与富文本 |
| 表格题/量表题组标题及单元内容 | `tableQuestion.vue`、`inventoryQuestion.vue` | 不等同于富文本内部的 table 节点 |
| 匹配题例题、子题和左右内容 | `matchQuestion.vue` | 可能包含匹配填空交互 |

## 4. 基础能力清单

| ID | 能力 | 当前事实 | 首轮口径 | 批次 |
|---|---|---|---|---|
| RT-B001 | 完整 `RichTextValue` 对象输入输出 | 旧对象包含 `text/html/resourceList/imgList/isHtml` | 新规范对象；宿主负责嵌入业务 JSON 和持久化 | P1 |
| RT-B002 | ProseMirror doc 运行时真相 | 新设计已确认 | 不持久化 Tiptap JSON | P1 |
| RT-B003 | 规范 HTML 导入与序列化 | 旧系统以 HTML 为正文 | 新输出只走当前 serializer | P1 |
| RT-B004 | 纯文本派生 | 旧对象保存 `text`，编辑器有 `getText()` | 从文档派生，不形成第二个可写真相 | P1 |
| RT-B005 | 历史对象与 HTML 导入 | 旧结构和四类语义通道已确认 | Legacy Adapter 单向迁入新规范 | P1 |
| RT-B006 | HTML 安全与 Schema 归一化 | 旧展示大量使用 `innerHTML` | 禁脚本/事件执行；未识别内容不保证原样 | P1 |
| RT-B007 | 诊断与迁移结果 | 旧实现多为 console/消息提示 | 可定位诊断独立于 `RichTextValue` | P1 |
| RT-B008 | Editor/Viewer/Readonly/Interactive 分层 | 新设计已确认 | Viewer 构建图不得穿透 Editor | P1 |
| RT-B009 | Vue 2/3 受控绑定 | 新设计已确认 | Vue 2 `value/input`；Vue 3 `modelValue/update:modelValue` | P1 |
| RT-B010 | 命令、状态查询与 `canExecute` | 新设计已确认 | 工具栏只调用命令；命令原子地产生新值 | P1 |
| RT-B011 | 选区、键盘、输入法与焦点 | 编辑器基本输入依赖 | 基础内核能力，需中英文 IME 验证 | P1 |
| RT-B012 | 撤销/重做 | 旧代码存在方法但无可见按钮 | 基础命令与快捷键；默认显示工具栏按钮，宿主可隐藏 | P1 |
| RT-B013 | 复制、剪切、粘贴与粘贴净化 | 旧代码拦截粘贴并拒绝文件 | 重新定义文本/HTML 白名单和文件策略 | P1 |
| RT-B014 | 段落、文本和换行 | 所有样本共同依赖 | 基础文档节点 | P1 |
| RT-B015 | 字体与字号 | 当前工具栏已启用 | 默认文本样式能力 | P1 |
| RT-B016 | 粗体、斜体、下划线、着重号 | 当前工具栏已启用 | 默认 Mark；着重号需兼容样式 | P1 |
| RT-B017 | 文字色与背景色 | 当前工具栏已启用 | 默认文本样式能力 | P1 |
| RT-B018 | 上标与下标 | 当前工具栏和真实样本均存在 | 默认 Mark | P1 |
| RT-B019 | 左/中/右对齐 | 当前工具栏已启用 | 默认段落属性 | P1 |
| RT-B020 | 增加/减少缩进、首行缩进 | 当前工具栏已启用 | 默认段落能力；限制合法范围 | P1 |
| RT-B021 | 有序列表 | 当前“列表”按钮实际执行 `InsertOrderedList`，样本有 `ol/li` | 首轮保留真实有序列表语义 | P1 |
| RT-B022 | 历史 `blockquote` 缩进迁移 | 样本仅一处 `margin-left:40px;border:none`，结合旧 `Indent` 命令判断为缩进包装 | 首轮不支持引用块；Legacy Adapter 转为普通段落左缩进 | P1 |
| RT-B023 | 编辑区 placeholder 与尺寸调整 | 当前组件支持 placeholder、min/max 和拖拽高度 | 作为 Vue Editor 外壳配置，不进入文档 Schema | P1 |
| RT-B024 | 工具栏显示、顺序和禁用 | 旧系统使用 `forbiddenTools` | 改为正向能力配置；实例创建后集合不可变 | P1 |
| RT-B025 | 纯文本/富文本模式切换 | 旧对象有 `isHtml`，弹窗支持“返回纯文本” | Editor 提供安全导入和纯文本派生；是否切换由宿主 UI 决定 | P1 |
| RT-B026 | 移动端与缩放渲染 | 旧 Viewer 根据 `isMobile/zoom` 调整填空和媒体交互 | Viewer/Interactive 必须覆盖触摸、缩放和响应式布局 | P1/P3 |

## 5. 默认媒体与通用扩展能力清单

| ID | 能力/插件候选 | 当前事实 | 主要节点或命令 | 批次 |
|---|---|---|---|---|
| RT-X001 | 空白占位符 | 当前以透明图片 `.white-space-placeholder` 实现 | 独立行内原子节点或等价规范表示 | P2 |
| RT-X002 | 拼音字符面板 | 当前提供带声调字符选择 | 插入字符命令，无需专用节点 | P2 |
| RT-X003 | 表格 | 当前支持插入及编辑行列数、表格宽度/单位、对齐、边框宽度、列宽；官方 `@tiptap/extension-table`/`TableKit` 还提供表头、合并/拆分、行列操作、单元格选择、复制粘贴和结构修复 | 优先直接采用官方 TableKit 能力，不主动屏蔽官方已提供功能；只补历史 `tableFrameBoxElement` 迁移、业务样式和官方未覆盖的兼容接缝，避免自研表格 Schema/算法 | P2 |
| RT-X004 | 公式 | 当前公式面板编辑 LaTeX，以 `<latex value fontsize>` 保存 | 公式节点、符号面板、编辑命令、规范 LaTeX 序列化 | P2 |
| RT-X005 | 普通字体分式 | 当前“分数”按钮生成可编辑的上下内容和横线；业务明确不使用公式数学字体 | 独立 fraction 插件只定义“分子/横线/分母”结构；不保存插件专属样式，内容样式由编辑器通用格式命令设置 | P2 |
| RT-X006 | 正文图片 | 当前支持上传、名称、名称字体、答题端隐藏名称、环绕、原图/缩略/自定义尺寸 | **默认能力**：长期一等正文 image 节点、属性解析和 Viewer/Interactive 展示；插入/上传/高级编辑可配置 | P1/P3 |
| RT-X007 | 图片编辑 | 当前支持缩放、裁剪、旋转、水平/垂直翻转和比例锁定 | 媒体默认能力之外的可选编辑增强，优先复用第三方；宿主负责实际上传 | P3 |
| RT-X008 | 图片查看与恢复 | 当前支持懒加载、失败占位、点击/双击放大和 reload | **默认能力**：Viewer/Interactive 媒体呈现和统一资源状态机 | P1/P3 |
| RT-X009 | 正文音频 | 当前支持时长、播放/暂停、进度跳转、错误重试和“至少听一遍” | **默认能力**：长期一等正文 audio 节点和基础交互呈现；播放策略可配置 | P1/P3 |
| RT-X010 | 正文视频 | 当前支持播放、名称展示和答题端隐藏名称 | **默认能力**：长期一等正文 video 节点和基础交互呈现；播放入口可配置 | P1/P3 |
| RT-X011 | 媒体播放协调 | 当前限制音视频并发播放并维护错误/播放状态 | **默认能力**：媒体运行时协调；瞬时播放状态不持久化 | P1/P3 |
| RT-X012 | 附件集合 | 当前 `resourceList/imgList` 位于 HTML 外，可增删改并整体左/中/右对齐 | 覆盖当前需求必须实现的内置可选能力；位于 `RichTextValue` 对象层而非正文节点，使用宿主 upload/resolver，后续可停止启用，不扩张为默认能力 | P3 |
| RT-X013 | 媒体公共元数据 | 当前包含 id/type/name/customName/font/fontSize/隐藏名称等 | 跨 image/audio/video 的共享值对象 | P3 |

## 6. 填空及题目接缝能力清单

| ID | 能力 | 当前事实 | 所有权与交付边界 | 批次 |
|---|---|---|---|---|
| RT-Q001 | 填空节点 | 当前 `inputFrameBoxElement + inputid + data` | Editor `blank` 负责节点编辑/序列化；`blankId` 对齐 Core | P4 |
| RT-Q002 | 填空外观配置 | 宽度 20–500、下划线/全边框 | 插件只负责呈现字段，不进入 Core 逻辑模型 | P4 |
| RT-Q003 | 六类填空规则 | 文本、数字、整数、小数、下拉、匹配；Core 已规范化 | Editor 负责规则编辑，Core 负责规范校验语义 | P4 |
| RT-Q004 | 填空作答交互 | 输入、清空、禁用、错误态、答案回显 | Editor `blank` Interactive 直接调用/读取 Core；`wj-ui` 复用，不重写校验 | P4 |
| RT-Q005 | 下拉与匹配填空 | 当前有弹层选择、拖放和选项 ID 答案 | Editor `blank` Interactive；按需接收 Core 题目上下文 | P4 |
| RT-Q006 | 跨空规则编辑 | 当前在 `completionQuestion.vue` 题目层维护 `strideList` | 不塞入通用节点；调用 Core 纯工具校验并由题目 UI 持有 | P4/Step 4 |
| RT-Q007 | 校验错误定位 | 新架构要求通过 `ValidationIssue.paths` 定位 `blankId` | Editor `blank` Interactive 读取 Core 诊断并完成 DOM 定位；不自行校验 | P4 |
| RT-Q008 | Coding 编码录入 | 管理端 `richHtmlShowCode.vue` 将填空节点转为 code 输入并校验编码重复 | 属于 Step 4 Coding 渲染器，不进入通用 Editor 或答题 Viewer | Step 4 |

## 7. 宿主能力清单

这些是完整业务链路必需能力，但不得被误实现为 Editor 内部网络或持久化代码。

| ID | 能力 | Editor/插件责任 | 宿主责任 | 设计批次 |
|---|---|---|---|---|
| RT-H001 | 富文本对象持久化 | 产出完整 `RichTextValue` | 嵌回题目/指导语等 JSON 并调用接口 | P1 |
| RT-H002 | 上传 | 发起能力请求、呈现 `idle/uploading/ready/error/canceled` 状态 | HTTP、鉴权、OSS/CDN、取消与实际重试；白名单和服务端最终校验 | P3/第 17 项 |
| RT-H003 | 全卷资源批量预取 | 提供资源引用收集纯工具，接收宿主 Resolver | 宿主扫描整卷资源 ID，调用 `findUrlById(ids)` 建立 URL 缓存 | P3/第 17 项 |
| RT-H004 | 资源地址解析 | 使用解析结果渲染并暴露失败/reload | 由资源引用解析实际 URL、刷新签名或鉴权；不把临时 URL 写入值对象 | P3/第 17 项 |
| RT-H005 | 图片处理结果回传 | 接收处理后的文件/Blob 或资源结果 | 是否本地处理、服务端处理及上传实现 | P3/第 17 项 |
| RT-H006 | 产品能力组合 | 执行创建前确定的 preset/plugins | 决定题型、页面和用户角色启用哪些能力 | 全批次 |

## 8. 非当前规划项

| ID | 能力 | 证据/原因 | 当前结论 |
|---|---|---|---|
| RT-C001 | 格式刷 | 旧模板已注释，仍有实现代码 | 当前不规划 |
| RT-C002 | 清除格式 | 旧模板已注释，仍有实现代码 | 当前不规划 |
| RT-C003 | 无序列表/任务列表 | 当前按钮实际只有有序列表 | 当前不规划，不伪造成已有能力 |
| RT-C004 | 标题层级/语义引用块 | 当前无工具栏和有效业务语义证据 | 当前不规划；历史伪引用块只迁移为段落缩进 |
| RT-C005 | 用户超链接 | `CreateLink` 仅被当作插入节点的定位技巧 | 当前不规划，不视为现有业务功能 |
| RT-C006 | 删除线、代码块、水平线 | 当前无启用证据 | 当前不规划 |
| RT-C007 | 协同编辑/评论/修订 | 已确认如需要另建版本化协议 | 当前不规划 |
| RT-C008 | 任意万能 `custom` 节点 | 与已确认的一类能力/插件原则冲突 | 明确不采用 |

## 9. 插件映射原则

```text
基础 preset
├── 文档结构：doc / paragraph / text / hardBreak
├── 基础 Mark：bold / italic / underline / emphasis / sub / sup
├── 文本样式：fontFamily / fontSize / color / background
├── 段落样式：alignment / indent / firstLineIndent
├── history / clipboard / commands
└── orderedList / blockquote-import

通用扩展
├── whitespace-placeholder
├── pinyin-command
├── table（可声明 table/row/cell 等多个节点）
├── formula（LaTeX 与数学字体）
├── fraction（普通字体的分子/分母排版）
├── image / audio / video（默认正文媒体能力；编辑入口可配置）
├── mediaPreset（聚合媒体上传/编辑增强）
└── attachments（同包内置、创建时启用的兼容能力；位于 RichTextValue 对象层，不是正文节点）

填空扩展
├── @liyun-fe/editor/blank
│   ├── 一次注册：Schema、解析、序列化、迁移和命令
│   ├── Editor：节点编辑与约束配置
│   ├── Readonly：不可输入的占位呈现
│   └── Interactive：直接连接 Core 答案与校验
└── wj-ui（复用 blank；只保留题型外壳、产品流程和 Coding 编码录入）
```

一个插件可以声明一个或多个协作节点/Mark；划分依据是稳定能力边界，不是机械地“一节点一插件”。第三方能力采用“官方优先、默认开放、薄封装补缺口”原则：只要官方能力能够覆盖现有业务且不会引入不可接受的构建/兼容成本，就直接纳入并开放其更丰富能力；本项目只实现历史迁移、业务契约、样式和官方不具备的能力，不重复实现已有算法。

## 10. 分批实施策略

能力清单在实现前一次性盘全并冻结首轮范围，代码按以下批次实现和验收：

| 批次 | 内容 | 独立完成门 |
|---|---|---|
| P0 设计与 PoC | 能力清单、Tiptap/ProseMirror 版本与 Vue 2.6/2.7/3、webpack 4/5 消费 PoC | 选型可行，清单与批次经确认 |
| P1 基础闭环 | `RichTextValue`、运行时、基础编辑、HTML/纯文本、Viewer、Vue 双绑定、安全、迁移基础 | 普通富文本可编辑、保存、重新加载和轻量展示 |
| P2 结构扩展 | 空白占位符、拼音、表格、公式、分式；表格优先采用官方 TableKit 的完整能力 | 当前非媒体结构在新规范中可往返；官方已有能力默认开放，项目只补迁移与缺口 |
| P3 媒体与附件 | 图片/编辑、音频、视频、附件、宿主上传与 resolver、失败/reload | 真实资源链路和三端渲染通过 |
| P4 填空与 Core 接缝 | `blank` 的节点编辑、六类约束、Readonly/Interactive、`blankId` 和 Core 直接接缝 | 出题数据可由 Core 解析，填空交互直接使用 Core 答案和校验，`wj-ui` 可直接复用 |

P1–P4 可以分批开发和验证，但首轮面向现有业务的稳定交付必须完成所有被标为当前必需的 P1–P4 能力及迁移对拍，不能把缺失能力藏在“后续插件”名义下。

## 11. 第 16–18 项确认记录

1. 基础能力清单初步确认：格式刷和清除格式当前不规划；首轮不支持语义引用块，唯一历史样本迁移为段落左缩进；撤销/重做提供基础命令、快捷键和默认按钮，宿主可隐藏。
2. 公式与分式已确认是两个独立插件；fraction 只提供简单的分子/横线/分母结构，内容样式复用编辑器通用格式命令，不建立专属样式协议。
3. 图片、音频、视频已确认作为默认正文媒体能力，采用各自的节点/渲染实现；媒体上传和高级编辑可通过 `mediaPreset` 聚合启用。附件为覆盖当前需求必须实现的同包内置兼容型可选能力，不要求另行 import，后续可由业务停止启用，不作为长期默认能力扩张。
4. 填空能力已确认由 `@liyun-fe/editor/blank` 提供一个可一次注册的完整能力声明，包含 Schema、命令、Editor、Readonly 和 Interactive，并按当前容器自动分派；Interactive 直接连接 Core，`wj-ui` 只提供题型外壳和 Core 上下文。该能力只表达填空，不使用宽泛的 questionnaire/preset 命名。
5. 无现行业务证据的候选能力已统一确认为当前不规划，不建立后续自动排期；未来出现真实需求时重新立项。
6. 表格采用官方 `@tiptap/extension-table`/`TableKit`，不主动屏蔽官方已有的表头、合并/拆分、行列操作、单元格选择、复制粘贴和结构修复能力；项目只补历史迁移、业务样式和缺口。
7. 第三方能力统一采用“官方优先、默认开放、薄封装补缺口”，满足业务且兼容成本可接受时不重复实现或人为裁剪。
8. HTML 安全方案已确认：输入先按分层白名单过滤，再进入已注册 Schema；不执行原始 HTML，资源 URL 由宿主 resolver 提供；安全样本执行风险为硬失败。
9. 资源解析方案已确认：整卷编排层批量收集全部资源 ID 并调用 `findUrlById(ids)`，Editor 提供纯收集工具但不直连后端；Resolver 只查宿主缓存，失败时由宿主执行 reload/刷新签名。
10. 第三方官方能力优先直接采用并默认开放；表格采用官方 `@tiptap/extension-table`/`TableKit`，项目只补迁移、业务样式和缺口。
11. Tiptap 精确版本先通过 Vue 2.6/2.7/3、webpack 4/5 和真实 tarball PoC 再冻结；普通 Editor、Viewer、Readonly、Interactive、`blank`、table、media 均需通过 bundle graph、运行时和安全验收，任一门禁失败即 fail-closed。
