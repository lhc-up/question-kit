# 04 RichText/editor 详细设计

> 状态：18 项设计问题已逐项确认，待项目负责人整体冻结复核。本文件承接已确认的总体架构边界；本阶段只设计 `@liyun-fe/editor`，不进入实现。已确认内容如需修改，必须先说明原因、影响和替代方案并重新取得项目负责人确认。

## 1. 设计目标与边界

本阶段为 `@liyun-fe/editor` 建立可实施的详细设计，使同一份富文本内容可以由出题端编辑、答题端轻量展示和交互，并保持 Vue 2.6、Vue 2.7、Vue 3 消费能力。设计必须覆盖四类历史 HTML 数据通道、构建时静态插件、Editor/Readonly/Interactive 三种模式、资源能力注入及真实 tarball 消费。

长期边界保持不变：

- Core 负责题目答案、BlankDefinition、单空校验和跨空规则，不负责富文本编辑或渲染。
- Editor 根能力不依赖 `wj-ui` 或问卷业务。
- `wj-ui` 负责题型外壳，不重新实现富文本编辑内核或 Core 规则。
- Tiptap/ProseMirror 只属于富文本实现，不进入 Core。
- 作答端不得因为展示富文本而加载完整编辑器、历史记录、选区命令或工具栏。

## 2. 第一批确认结论

### 2.1 同包多入口和双 Vue 绑定

`@liyun-fe/editor` 使用共享框架无关内核，并分别提供 Vue 2 与 Vue 3 绑定。首批逻辑入口为：

```text
@liyun-fe/editor
@liyun-fe/editor/plugin
@liyun-fe/editor/vue2
@liyun-fe/editor/vue3
@liyun-fe/editor/viewer/vue2
@liyun-fe/editor/viewer/vue3
@liyun-fe/editor/blank
@liyun-fe/editor/style.css
```

精确入口数量和命名在公共 API 批次统一复核；不得使用通配符导出或公开内部源码路径。

### 2.2 Tiptap Core 作为编辑内核

当前选型方向为基于 Tiptap Core 建立框架无关编辑内核和插件体系，Vue 2/3 绑定分别复用或薄封装官方能力。通用 Extension、Schema、命令、HTML 转换和 ProseMirror Plugin 只实现一次，不按 Vue 版本复制。

该方向在冻结前必须通过 Vue 2.6、2.7、3 和 webpack 4/现代构建消费者 PoC；Tiptap、`@tiptap/pm` 及 Vue 绑定的精确版本、依赖交付方式和是否重导出官方符号尚未冻结。若 PoC 证明版本共存或产物隔离不可接受，再重新比较直接 ProseMirror 方案，不在没有证据时提前放弃 Tiptap。

### 2.3 编辑运行时与轻量 Viewer 分离

Editor 和 Viewer 必须是独立构建图：

```text
出题端：Vue binding -> Tiptap Editor -> 插件/命令 -> RichTextValue -> 宿主写回题目 JSON
答题端：Viewer binding -> 轻量节点分派/渲染 -> Core Question
```

Viewer 不依赖 Tiptap Editor 或 ProseMirror 编辑模块，不包含历史记录、选区命令和工具栏。作答端只导入 Viewer 子入口。构建门禁必须扫描 Viewer bundle graph，证明没有编辑器依赖穿透。

### 2.4 通用 Editor 与可选填空能力

通用能力不默认包含填空语义。填空是当前唯一需要连接 Core 的富文本能力，作为同包可选 `blank` 入口提供；内联媒体属于目标业务的默认正文能力，分式、表格和公式属于与问卷无关但按需启用的结构扩展：

```ts
import { createEditor } from '@liyun-fe/editor'
import { blankPlugin } from '@liyun-fe/editor/blank'
```

普通团队项目不加载该能力。未注册 `blank` 时，不建立自定义未知节点或原样保真承诺；已有填空节点交给标准 HTML 解析和 Schema 归一化，允许被简化、重排或丢弃，但不得执行任意代码。

### 2.5 `blank` 到 Core 的单向可选依赖

依赖方向固定为：

```text
@liyun-fe/wj-core
        ↑ optional peer
@liyun-fe/editor/blank
```

- Editor 根入口、通用插件和普通 Viewer 不导入 Core。
- 只有 `blank` 子入口使用 Core 公共类型和纯工具，不复制 BlankDefinition、ValidationIssue、答案或跨空语义。
- `blank` 提供填空节点的 Editor、Readonly 和 Interactive 能力；Interactive 只消费通用 `BlankInteractionState`、发出 `BlankInputEvent`，由 `wj-ui` 适配器调用 Core 并回传答案/诊断状态，不在 Editor 内建立第二份答案状态。
- `@liyun-fe/wj-core` 在 editor manifest 中作为 optional peer；普通 Editor 用户不需要安装。使用 `blank` 的消费者必须提供兼容 Core 版本。
- `wj-ui` 直接复用 `blank`，负责题型外壳、产品流程以及 `Paper/Question ↔ BlankInteractionState` 适配，不自研第二套填空插件或校验器。
- Core 永远不依赖 Editor。

### 4.16 `blank` 节点与业务类型命名（已确认）

ProseMirror/Tiptap 节点使用标准结构 `{ type, attrs }`。`type: 'blank'` 只表示文档节点类型；节点内的业务输入类型统一使用 `attrs.inputType`，不使用与节点层容易混淆的 `kind` 或再次复用节点 `type`：

```ts
{
  type: 'blank',
  attrs: {
    blankId: 'blank-1',
    inputType: 'number',
    placeholder: '请输入',
    width: 120,
    displayStyle: 'underline'
  }
}
```

`blankId` 是节点与 Core `BlankDefinition.id` 的稳定关联键。新建或复制节点时由 Editor blank 能力生成；历史迁移优先复用 `inputid`，缺失或冲突时由迁移层生成稳定 ID。Core 负责校验和消费 ID，不在渲染时重新生成。

节点属性属于富文本文档层，`BlankDefinition` 属于 Core 业务语义层。两者通过 `blankId/id` 关联；约束校验仍以 Core 的 `BlankDefinition` 为准，节点只保存解析和展示所需的可序列化属性。

### 4.17 历史填空解析工具归属（已确认）

历史填空的业务语义解析、属性归一化和诊断由 Core 提供公共纯工具，例如 `parseLegacyBlankDefinition`；Editor blank 只负责把历史 DOM 节点迁移为新的 Tiptap `blank` 节点，并调用 Core 工具获得规范业务定义。Editor 不复制 `type/isNull/minValue` 等转换规则，Core 也不依赖 Editor。普通 Editor 用户不加载这些工具，只有启用 `blank` 能力时才通过可选依赖使用。
- 上传、资源选择、鉴权和地址解析仍通过宿主能力注入，不因此进入 Core。

## 3. 问卷富文本初步执行链

出题端使用完整 Editor 和可选 `blank` 能力创建或修改填空节点，并通过 Core 公共工具校验填空约束；跨空表达式仍由题目 UI 编辑并由 Core 校验。答题端由 `blank` 的 Interactive 渲染器在轻量 Viewer 中定位填空节点，发出 `BlankInputEvent`；`wj-ui` 适配器将事件转换为 Core Question 答案操作，并将 `ValidationIssue.paths` 转换为 `BlankInteractionState.diagnostics` 回传；渲染器本身不实现单空或跨空规则。

本节只冻结职责方向。持久化 DTO、编辑命令、Viewer 插件协议、错误呈现和资源生命周期将在后续问题中逐项确认。

## 4. 第二批已确认部分

### 4.1 运行时文档真相与持久化边界

Editor 运行时以 ProseMirror doc 为唯一可写内容真相，不同步维护可写 HTML，也不将 Tiptap JSON 持久化到题目 JSON、接口或数据库。Editor 对外产出完整的 `RichTextValue` 对象，由宿主将其作为题目 JSON 中的富文本字段保存；HTML 只是该对象中的规范内容字段之一，附件、资源、版本和迁移信息等不能因序列化为裸字符串而丢失。Core 的语义解析器读取 `RichTextValue` 中的 HTML 字段生成 `StemModel`。纯文本、HTML 和其他索引均从运行时文档派生；协同编辑或结构化 JSON 存储如有需要，后续另建带版本的协议。

### 4.2 新规范与历史 HTML 单向兼容

新 HTML 规范必须按当前目标独立设计，不得为了兼容历史而直接采用旧规范。若历史表示经重新评估后仍然合理，新规范可以与其相似或相同；判断依据是新规范本身，而不是刻意追求不同。

历史 HTML 只作为输入兼容：Legacy Adapter 将其导入规范文档，保存和新建统一由规范 serializer 输出，不提供“旧格式导出模式”。读取旧数据后保存即按新规范升级，并提供复用同一导入/导出链的批量迁移纯工具。迁移期 Viewer 与 Core 同时读取新旧格式，但任何新输出只遵循当前规范。

### 4.3 附件与正文资源分权

历史 `imgList/resourceList` 本质是富文本的附属附件集合，不等同于 HTML 中有明确位置的内嵌资源节点。新设计在领域上区分正文内容、附件和宿主资源服务，但附件能力仍内置在同一 Editor 代码和入口中，不要求调用方另行 import 插件；启用附件能力后才展示入口和开放操作。

附件启用、插件加载和能力配置的精确 API 字段名将在后续 API 设计阶段统一确定；本阶段已确认其按需启用、静态注册和宿主资源服务边界，现有示例对象不构成最终签名。

### 4.4 `RichTextValue` 对象与宿主持久化（已确认）

新版定义独立的规范 `RichTextValue` 对象，不把富文本值降级为裸 HTML 字符串。`RichTextValue` 作为对象依附在题目 JSON 的富文本字段中，由宿主负责整体写回接口或数据库；Editor 只负责运行时文档与该对象之间的转换，不负责题目 JSON、接口或数据库的最终持久化。

对象中的 HTML 是规范正文内容字段，但不是全部数据。附件、正文资源引用、版本/迁移信息以及约定的其他领域字段必须在对象层保留。历史 `imgList`、`resourceList` 等字段只由 Legacy Adapter 负责导入规范对象；新版 serializer 只输出规范对象，不提供按旧字段形状导出的模式。未识别的扩展信息不得在 Editor 往返转换中静默丢失，具体扩展承载位置在后续值对象字段设计中确认。

### 4.5 能力默认值与插件启用（已确认）

Editor 提供稳定的基础能力默认集合，普通文本编辑、基础格式、规范文档导入/导出、只读渲染和内联媒体内容解释/展示属于默认能力。附件、表格、分式、公式和填空等按需能力不因安装 `@liyun-fe/editor` 而隐式开放其编辑入口或高级结构，宿主必须在实例创建前通过显式能力配置或静态插件集合启用。实例创建后插件注册表和能力集合均不可变；运行时只允许执行已注册能力，不提供临时动态注入。

未启用高级插件时，输入中的未知或未支持内容不进入自定义未知节点模型，而是交给标准 HTML 解析和 Schema 归一化；允许被简化、重排或丢弃，但不得执行脚本、事件属性或其他任意代码。具体配置字段和插件入口名称在第 11–13 项统一确认。

### 4.6 插件身份、版本与冲突处理（已确认）

插件采用稳定身份与显式版本声明：每个插件至少声明稳定 `id`、插件协议版本和所支持的节点/能力版本。插件通过静态 import 进入消费方构建产物，不支持远程下载、运行时 `eval` 或根据文档内容动态加载代码。实例创建前完成插件集合校验；同一 `id` 重复注册、协议版本不兼容、节点声明冲突或依赖版本不满足时，创建阶段直接失败并返回可定位诊断，不在运行时静默覆盖。

文档中的节点版本用于判断 `RichTextValue` 是否可安全读写；旧版本数据由插件声明迁移函数转换，新版本插件不得无声明地改写不属于自身的字段。插件未注册或迁移失败时按标准 HTML 解析和 Schema 归一化继续处理，不承诺原始节点保留，也不伪造已完成的语义迁移。精确字段名、版本范围语法和迁移函数签名在 API 设计阶段确定，但不得改变上述创建前校验和显式迁移原则。

### 4.7 未知节点与历史 HTML 迁移（已确认）

不为未识别内容设计自定义“未知节点”类型，也不承诺未识别内容在 Editor 往返后原样保留。Legacy Adapter 先识别四类既有语义通道并迁移为规范节点和 `RichTextValue` 对象；无法识别的标签、属性或嵌套结构交给 Tiptap/ProseMirror 的标准 HTML 解析和 Schema 归一化处理。Tiptap 可以按自身规则保留、简化、重排或丢弃这些内容，库方不对其原样输出作保证。

安全边界仍由当前 HTML 导入、Tiptap Schema 和渲染层共同承担：未知内容不得执行脚本、事件属性或其他任意代码；Readonly/Viewer 只渲染经过规范解析后的结果。保存或新建时统一使用当前 serializer，不提供旧格式导出模式；迁移失败产生诊断并按标准解析结果继续，不伪造已完成的语义迁移。

### 4.8 Viewer 与三类渲染能力入口（已确认）

`Viewer` 是轻量渲染底座，负责规范文档解析后的节点分派、公共上下文和安全渲染；它不加载编辑器命令、历史记录、选区或工具栏。`Readonly` 在 Viewer 底座上提供无交互只读呈现，`Interactive` 在 Viewer 底座上提供受限交互呈现（例如填空输入、资源点击），两者均不加载完整 Editor。`Editor` 作为独立能力入口提供完整编辑运行时。

四类能力保持独立公开入口和独立构建边界，答题端只依赖 Viewer/Readonly/Interactive 相关入口，不能因导入轻量渲染能力而把完整 Editor 依赖穿透进消费方 bundle。具体 Vue 组件导出名、参数和事件在第 14 项确认。

### 4.9 Vue 2/3 值绑定与变更事件（已确认）

两套 Vue 绑定对外保持语义一致，但遵循各自主流的受控值契约：Vue 2 使用 `value`/`input`，Vue 3 使用 `modelValue`/`update:modelValue`。两者绑定的都是完整 `RichTextValue` 对象，不绑定单独 HTML 字符串。只有 Editor 内容编辑会产生新的 `RichTextValue`，且不直接修改宿主传入对象；Readonly 和 Interactive 都把 `RichTextValue` 作为只读内容输入，不发出其模型更新。Interactive 的作答变化直接提交给 Core，必要时只发独立的交互通知，不把答案混入 `RichTextValue`。错误、迁移诊断、资源状态等也通过独立事件或状态通道传递。

### 4.10 命令、工具栏与配置弹窗（已确认）

编辑命令由 Editor 内核或插件提供，工具栏和配置弹窗只负责呈现、查询当前状态并调用命令，不直接操作 ProseMirror transaction 或其他内部状态。插件可以声明命令、查询方法、工具栏入口和配置项；宿主通过配置控制工具栏的显示、顺序和禁用状态。命令必须提供可执行性判断，执行成功后以原子方式产生新的 `RichTextValue`。Viewer、Readonly 和 Interactive 不加载工具栏或编辑命令。

### 4.11 语义节点分类与插件能力边界（已确认）

填空、分数框、内嵌表格、公式和资源节点既是当前系统已有能力的规范化总结，也是后续扩展节点的设计约束。一类节点对应一类相对稳定的领域能力，由独立插件负责其 Tiptap/ProseMirror 文档 Schema、解析、序列化、命令、迁移和 Editor/Readonly/Interactive 渲染。这里的“文档 Schema”包含节点/Mark 类型、属性、允许的子内容与结构约束，以及 HTML parse/render 规则；它不是题目 JSON Schema，也不是 Core 的业务领域模型。Editor 只提供通用文档运行时和插件协调，不把所有节点塞进一个万能 `custom` 类型。

后续新增节点必须遵循同一插件契约，明确节点身份、版本、依赖和安全边界，再决定是否进入 Core 的题目语义范围。新节点不复用历史 DOM 包装结构；若节点不承载 Core 语义，则保持在 RichText/editor 插件域内，只有需要题目答案或校验联动时才通过明确的桥接契约接入 UI/Core。

具体节点 Schema 设计前必须先冻结完整能力清单、基础/扩展分类和实施批次。当前盘点见 `04-RichText能力清单.md`：清单以管理端、答题端、真实样本和冻结架构的能力并集为基线；基础文本能力和内联媒体内容解释/展示默认启用，表格、分式、公式、附件和按需 `blank` 能力在实例创建前显式启用，上传、鉴权、资源地址解析和最终持久化归宿主。能力范围一次性盘全，P1–P4 分批实现和独立验收，首轮稳定交付仍须覆盖全部当前必需项。

第三方能力统一采用“官方优先、默认开放、薄封装补缺口”原则：若官方插件能覆盖现有业务且不会引入不可接受的构建或兼容成本，直接采用其能力并默认开放，不为保持最小功能集而主动屏蔽；本项目只补历史数据迁移、业务样式、宿主契约和官方未覆盖的能力，不重复实现官方已有的 Schema、命令或结构修复算法。

### 4.12 `blank` 与 Editor/Viewer 集成（已确认）

`@liyun-fe/editor/blank` 提供一个完整的 `blank` 能力声明，而不是要求消费方分别拼装三套组件。该能力在实例创建前注册一次，同时声明填空节点的 ProseMirror Schema、HTML 解析/序列化、迁移、编辑命令，以及 Editor、Readonly、Interactive 三种实现。Editor/Viewer 的通用插件注册表按当前容器模式自动选择对应实现。

- Editor 实现负责填空节点的插入、删除、选择和约束配置，修改运行时文档并产生新的 `RichTextValue`。
- Readonly 实现只呈现不可输入的填空占位，不加载编辑命令，不修改 `RichTextValue`。
- Interactive 实现根据通用 `BlankInteractionState` 初始化答案和校验状态，输入时发出 `BlankInputEvent`，并在状态回传后刷新 DOM；它不保存第二份答案，也不把作答状态写进 `RichTextValue`。
- `wj-ui` 负责提供题型外壳、产品流程和 `createBlankInteractionAdapter`，直接复用上述能力，不实现填空插件或第二套校验器。

`blank` 使用 Editor 已有的统一静态插件协议，但它是 Editor 包官方提供的按需能力。普通 Editor/Viewer 不注册该能力时，其代码、声明和 bundle 均不得引用 Core。

### 4.13 第三方能力采用策略（已确认）

第三方官方能力优先直接采用并默认开放：只要官方插件能够覆盖现有业务，且不会引入不可接受的构建、版本或运行时兼容成本，就不为保持最小功能集而主动屏蔽其更丰富的能力。项目只补历史数据迁移、业务样式、宿主契约和官方未覆盖的部分，不重复实现官方已有的 Schema、命令或结构修复算法。若官方能力不足，再在其上做薄封装；若兼容成本不可接受，才重新评估替代方案。

表格首选 `@tiptap/extension-table` 的 `TableKit`，开放其官方支持的表头、行列操作、合并/拆分、单元格选择、复制粘贴和结构修复等能力；项目补历史 `tableFrameBoxElement` 迁移和现有业务样式，不自研表格核心算法。

### 4.14 资源上传、解析与失败恢复（已确认）

Editor 和资源插件不内置 HTTP、鉴权、OSS/CDN 或数据库逻辑。宿主注入上传能力，插件只提交文件和上下文并管理呈现状态；宿主返回不含临时签名 URL 的资源引用，展示时再通过宿主 resolver 解析实际地址。整卷场景沿用批量预取：宿主或整卷编排层先收集题干、选项、提示和附件中的全部资源 ID，调用后端批量接口换取 URL 并建立缓存，再将 Resolver 注入各个富文本实例。

```text
宿主 collectResourceRefs(paper) -> resourceIds[]
宿主 findUrlById(resourceIds[]) -> ResourceUrlMap
宿主 upload(file, context) -> ResourceRef
Editor/插件：idle -> uploading -> ready/error/canceled
宿主 resolveResourceUrl(ResourceRef) -> URL
```

- 内联图片、音频和视频节点保存资源引用及展示属性，不把临时签名 URL 写入 `RichTextValue`。
- 附件集合保存在 `RichTextValue` 对象层，不作为正文节点；附件能力显式启用，后续业务可以停止启用而不影响正文媒体。
- 只有 `ready` 资源进入稳定持久化值；上传失败、地址解析失败和播放失败保留可定位状态，并提供 `reload`。
- `reload` 由 Editor/插件触发，实际重试由宿主执行，可重新解析 URL、刷新签名或重新鉴权。
- Editor 提供无副作用的资源引用收集纯工具，宿主可在整卷编排层复用；Editor 不要求业务自行解析 HTML，也不调用具体的 `findUrlById` 接口。
- 文件类型、扩展名和大小采用白名单校验，服务端是最终校验方；资源 URL 不通过未经处理的 HTML 直接执行，值对象和日志不得携带 token、Cookie 或其他凭证。

### 4.15 HTML 安全、版本 PoC 与验收门禁（已确认）

HTML 输入先经过按标签、属性、样式和 URL 协议划分的白名单过滤，再交给已注册 Tiptap/ProseMirror Schema 解析；不直接将原始 HTML 通过 `innerHTML` 或 `v-html` 作为通用渲染路径。脚本、事件属性、危险 URL、可执行资源和未经插件声明的危险属性必须在进入运行时文档前被拒绝或删除；未识别结构仍按标准 Schema 归一化，不承诺原样保留。资源 URL 由宿主 resolver 提供，值对象和日志不得携带 token、Cookie 或其他凭证。

白名单按基础能力和插件能力分层声明，插件只能扩大自身节点/属性的合法集合，不能绕过全局安全禁令。宿主继续配置 CSP、资源域名和服务端文件/HTML 校验。安全验收必须覆盖脚本、事件属性、危险 URL、异常嵌套、超长输入、未注册插件节点和恶意资源引用样本；任一执行风险均为硬失败。

Tiptap 精确版本不在设计阶段凭空冻结，必须先完成 Vue 2.6/2.7/3 与 webpack 4/5 的真实消费 PoC，再冻结版本、依赖图和完整验收矩阵。普通 Editor、Viewer、Readonly、Interactive、`blank`、table、media 入口均需用真实 tarball 做构建图和运行时验证；任一兼容、依赖或安全门禁失败，均按 fail-closed 处理。

## 5. 设计问题总表与恢复入口

Step 3 当前规划 18 项，已确认 1–18，进入整体冻结复核：

9. 新规范 `RichTextValue/EditorValue` 的最终结构。
10. 内置能力、插件加载和功能启用方式。
11. 插件身份、版本、依赖、冲突和迁移协议。
12. 未识别内容的标准 Schema 归一化及历史 HTML 单向迁移细节。
13. Editor、Viewer、Readonly、Interactive 的公共 API。
14. Vue 2/3 的 props、events、slots 和 `v-model` 契约。
15. 工具栏、配置弹窗与编辑命令如何协作。
16. 填空、分数框、内嵌表格、公式、资源节点的新规范。
17. 上传、附件、资源解析、失败和 reload 生命周期。
18. HTML 安全、Tiptap 版本/打包 PoC、测试和验收矩阵。

下次从第 16 项继续，先确定填空、分数框、内嵌表格、公式和资源节点的新规范；不要把讨论中用于说明的 `capabilities.attachments` 等示例写成正式 API。继续保持逐项确认、五项一批落盘。
