# 总体架构

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/03-架构设计.md`

## 0. 架构治理准则

- 代码的设计与实现必须服从已冻结的架构设计；如发现实现需要偏离架构，必须先回到架构文档评审并更新契约，不能在代码中自行绕开。
- 任何架构设计、架构契约或架构边界的修改，必须先逐项与项目负责人确认；未经确认，不得直接修改架构文档或以代码实现隐式改变架构。

---

## 1. 目标态一览

```
宿主（admin / eachina★ / answer / 未来）
  │  不进库：业务壳 · API/context · Electron · OSS 上传实现 · 登录态 …
  │
  │  PaperInput = string | Readonly<RawPaperSchema>（D-010b）
  │  宿主自行从 paperJson / paperCodeJson 中选择一份完整试卷载荷
  ▼
ui / core 公共入口
  │
  ▼
core 默认 adapters ← 固定自动执行；PaperInput → PaperSchema；不开放宿主注册
  │
  ├──────────────┐
  ▼              ▼
 ui              core
 DOM 100%        零 DOM · 纯 TS · 可 Node 跑
 保留 SFC 模板   Rollup 构建 JS + tsc 类型/声明
 普通 JS script  无 Vue/DOM 依赖（框架无关）
 自研组件        schema · Paper/Page/Question · RuleEngine(推)
                 blank · shuffle · stats · persistence …
```

**三条结构性保证**（来自 02）：

1. **输入边界**（D-010b）：库只接收宿主选择的一份完整原始试卷载荷；`paperJson` / `paperCodeJson` 是业务字段名，库不识别也不决定优先级。`paperEntity` 其余字段由业务方 props/options 传入。
2. **一致性保证**（D-011/012/022）：逻辑在 core、模板在 ui；ui 保留 SFC 模板但预编译内部 TypeScript，SFC script 为普通 JavaScript；样式库前缀 BEM + CSS 变量。
3. **分层职责**（D-020）：Question 只管自身作答、不知规则；跨题逻辑在 Paper/Page；RuleEngine 推模式。

---

## 2. 包与仓库布局

### 2.1 逻辑包（已定）

| 包 | 形态 | 依据 |
|---|---|---|
| **core** | 纯 TS · 零 DOM · Rollup 构建 JS · tsc 类型检查/声明 · 单包内部模块化 | D-010, D-011, D-041 |
| **ui** | 保留单套 SFC 模板 · SFC 只含模板与普通 JavaScript script · internal TypeScript 预编译为 JS/声明 · `src/styles/` 生成唯一 `style.css` | D-010, D-011 |
| **adapters** | core 包内的**固定入站管道**：单份 `PaperInput` 经全部默认层按固定顺序归一化；当前不开放自定义 Adapter 或题型注册 | D-010, D-010b, **D-098** |

### 2.2 物理仓 / 命名 / registry（已定 → D-094 / D-097）

| 项 | 结论 | 状态 |
|---|---|---|
| **仓库布局** | **不使用 monorepo**；**`wj-core` 一仓 · `wj-ui` 一仓**（独立 git、独立发版） | ✅ D-097 |
| 包名 | 仓库名、逻辑名和本地私有临时 npm 基础名为 `wj-core` / `wj-ui`；最终 npm 标识（含 scope）在首次正式发布前按 registry 规则确认 | 🟡 部分定 |
| 版本与发布 | 两仓独立 SemVer、Changesets、Release PR、CI、tag 和 release；UI 仅在依赖未发布的新 Core 契约时后发 | ✅ D-004 |

### 2.3 core 内部目录（已定骨架 → **`core.md` §2 功能域**）

```
shared/  core/  adapter/
core/schema/  core/paper/  core/page/  core/question/  core/rule/  core/capabilities/
```

（D-041 概念落入域内二级目录，不再平铺；D-104）

### 2.4 ui 内部目录（已定骨架，展开见 `ui.md`）

```
answer/  edit/  coding/  shared/
```

物理目录三套、业务面四个：预览 = answer + `readonly`（D-042, D-013）。

### 2.5 发布产物与入口（已定）

- 两包只发布 ESM `.js`，不发布 CJS、UMD 或 IIFE；发布包使用 `type: module`，`main` / `module` 指向同一根入口，`types` 指向根声明文件。
- Node 24 是源码仓开发工具链：源码私有 manifest 可声明 `>=24 <25`，版本文件和 `packageManager` 锁定具体 Node/npm；发布 manifest 不写开发期 engines。两仓可分别验证并独立升级工具链。
- `dist/` 只是未提交的构建暂存目录，tarball 和临时消费者同样不提交。完整门禁从空目录构建并从 `dist` 根打包，安装包根不再嵌套一层 `dist/`。
- 源码侧维护一份显式公共入口清单，构建据此生成 `dist/package.json#exports` 并校验实体文件、声明文件和公开路径。webpack4 依赖 `main` / `module` / `types` 与实体路径，现代工具使用 `exports`。
- 入口清单逐项生成根/子路径的 ESM、框架无关声明和 webpack4 实体目录；exports 不使用通配符或 `require` 条件。包内 JS/SFC/声明的相对 import 使用 `.js` 扩展名，内部实体不因 webpack4 可深导入而成为公共契约。
- Vue/Core 是 UI 必需 peer，范围只覆盖实际验证区间。构建默认 externalize peer 与普通 runtime dependencies；内联依赖必须进入显式 allowlist，且不得同时保留为发布 dependencies。
- 以 `npm pack --json` 校验实际文件清单、允许项和禁止项，并对 tarball 执行 manifest、exports、声明、依赖、语法、隔离安装和导入验证；不要求字节级可重复哈希。
- `wj-core` 设置 `sideEffects: false`；`wj-ui` 只把 `./style.css` 声明为 side effect。两包发布外置 `.js.map` / `.css.map`，包含 `sourcesContent` 且只使用有效相对源路径，不发布 `.d.ts.map`。
- `wj-ui` 的发布 SFC 不含 style block，也不导入 CSS；作者态样式集中于 `src/styles/` 并构建成唯一 `style.css`，由宿主显式引入一次。
- 发布包 `package.json` 只保留消费者字段，不包含 scripts/devDependencies；registry 未接入时源码和 dist 清单均保持 `private: true` 且不写占位 `publishConfig`，未知 repository 不伪造，开发期 Node 24 基线不写入发布包 engines。
- UI 组件值声明不绑定 Vue2/3 专属类型；公共 props/events/ref 单独导出。Core 声明不引用 Vue/DOM，UI 声明不发布全局 `*.vue` shim；最低 TypeScript 声明语法版本与当前版本都必须解析实际 tarball。
- manifest 与 lockfile 必须一致并以 `npm ci` 复现。依赖新增/升级记录分类、必要性、体积、许可证和替代方案；实际安装图与 tarball 运行时图生成依赖/许可证清单。在线漏洞和公司许可证策略只在真实条件具备后阻断，不伪造扫描结论。
- 两包分别发布与当前能力一致的 README 和 Changesets 生成的 CHANGELOG；文档入口由隔离消费者使用。许可证未获批时使用 `UNLICENSED`，未知 repository/homepage/bugs/作者/支持渠道不写占位值，首次发布 onboarding 时补齐真实信息。
- 每次正式发布从实际 tarball 保存机器可读公共 API 基线；后续以静态契约差异、行为契约测试和 Changeset 共同校验 SemVer。首次公开发布建立首个对外基线，Step 1 只验证机制和负向样本。

---

## 3. 分层职责（跨包契约的核心）

### 3.1 Question 层（core 模型 + ui 题型组件）

| 做 | 不做 |
|---|---|
| 自身作答交互；`getAnswer()` **永远能拿到答案**（含隐藏态） | 不参与跨题逻辑；**不知道规则存在** |
| `getLegalAnswer()` **只返回合法答案或 undefined** | 不决定是否收隐藏题答案（业务/Paper API 参数决定） |
| 题型多态（17 独立题型 + 容器） | 不广播「我该不该显示」 |


### 3.2 Page / Paper 层

| 做 |
|---|
| 显隐 / 跳转 / 选项关联（经 RuleEngine） |
| 必答集（隐藏 → 退出必答，D-030） |
| 进度 / 交卷校验 / 答案收集范围（是否遍历隐藏题） |
| 题号运行时计算（`index` 不可靠，F-073b） |


### 3.3 RuleEngine

| 项 | 结论 |
|---|---|
| 公理 | 单向依赖（D-025）；规则与乱序互斥（D-036） |
| 目标态 | 已选选项被禁用时自动取消（D-026） |
| 留给详细设计 | F-092：数据层清洗 vs 运行时判定 |

### 3.4 adapters（Core 固定入站管道 · D-098 修正）

> 当前 adapters 只做一件事：在卷级公共入口内部把宿主选中的单份原始 `PaperInput` 归一成合法 core schema。它不知道该载荷来自业务的 `paperJson` 还是 `paperCodeJson`，不是宿主扩展层，也不负责把 core answers 转成业务提交载荷。

```
inbound（试卷/编码）
宿主 PaperInput
        │
        ▼
┌────────────────────────────┐
│ 默认 adapters（core 内置）   │
│ 例：show/visiable→visible   │
│   · 老字段 migrate          │
│   · optionList 结构兼容      │
│   · 未知题型过滤             │
└──────────────┬─────────────┘
               ▼
     core Paper / schema
     （业务字段不进 core 解析逻辑）
```

| 原则 | 说明 |
|---|---|
| **多层** | 默认层可拆多个（按功能划分，解决共性/历史问题），非单函数 |
| **顺序** | Core 按固定顺序执行全部默认层；宿主不可插入、替换或跳过 |
| **边界** | 只做数据形态转换/归一；**不做**跨题业务规则（那是 RuleEngine） |
| **位置** | 管道编排和默认实现均随 **core** 发布；只暴露执行结果，不暴露 Adapter 注册 API |
| **单向** | adapters 只做单份 `PaperInput → PaperSchema`；不承担 schema 反向转换。Answer runtime 不回写输入；Edit/Coding 编辑规范 Schema Draft，具体输出契约见 D-101 与 Step 3 的 DD-UI-01 |

- 保持后端 `paperJson` / `paperCodeJson` 结构兼容；二者都是完整试卷结构，后者只在编码位置增加字符串 `code`。宿主选择其中一份传入，库不读取业务字段名。
- `show`/`visiable` → **`visible`**：inbound 默认 adapter 单向归一（D-095）+ 出题端停写 + 后端迁存量（D-023）。
- 未知题型在默认 Adapter 中递归过滤；过滤后不自动删除空 Page。UI/runtime 只面对固定支持的 17 个题型，不提供动态题型注册。

答案出站边界：core 直接产出契约 V0 `AnswerMap`；如果业务需要历史提交格式，由宿主或未来独立出站层处理，不属于当前 adapter 职责。


### 3.5 Coding 跨包契约

- Core 在 `core/coding/` 编排整卷生成、清空和校验；各题型的编码字段、稳定字段顺序和字段角色位于 `core/question/impl/<type>/coding.ts`。校验占用索引和 `InternalCodeRef` 是单次调用内的临时结构，不进入 PaperSchema。
- `generateCodes()` / `clearCodes()` 同步原子更新当前 Draft、返回引用隔离的完整 PaperSchema，并把旧 ValidationState 重置为“未校验”；不自动校验，也不发公共事件。
- 编码默认策略为最大长度 30、字符集 `[A-Za-z0-9_]`、前缀重复长度 8；可选 `CodingPolicy` 只允许覆盖最大长度、前缀长度，或用完整正则及错误文案替代默认格式/长度。算法、规则顺序、字段角色和 issue 结构仍由 Core 固定。
- 保留现有八列编码 Excel 模板及全量导入语义。Core 负责结构化行生成、匹配和原子全量应用，UI/宿主负责 `.xls/.xlsx` 文件；缺少题目或字段即清空，未知题目 ID 忽略。
- `validate()` 同步更新 ValidationState 并返回全部 `PaperCodingIssue`，不操作页面或 DOM。异步 `revealFirstIssue(result)` 由 ui 负责切页、等待一次 Vue 渲染并滚动到首错题根节点。
- 每个公开题型子路径导出 Coding.vue，因此其 props 与 `change(nextQuestionSchema)` 是公共契约；CodingPage 的逐层传播与 DOM 标记是包内协议，CodingPaper 不提供公共 change 事件。
- 宿主通过 ref 主动翻页，可用 `blockPageChangeOnError` 控制当前页校验门禁。零页合法且不挂载 CodingPage。

---

## 4. 数据与题型范围

### 4.1 输入

| 输入 | 谁消费 |
|---|---|
| `PaperInput = string \| Readonly<RawPaperSchema>` | core + ui 的卷级入口；宿主从 `paperJson` / `paperCodeJson` 中选择一份完整载荷 |
| `showPanel` / `crossPage` / `guideReadTime` 等 | **不进 core 解析**；业务方 props 传入（若 ui 提供到 Paper 级则由 ui 接收） |

### 4.2 题型

| 项 | 结论 |
|---|---|
| 范围 | 问卷 ∪ 试卷并集（D-009） |
| 独立题型 | **17** 种（181 匹配子题 = 富文本条目，非独立题） |
| 交互题(19) | 壳 + zip + iframe；库管壳，不管 zip 内；OSS 上传在业务侧（D-032, F-078） |

### 4.3 答案与非法清理

- 题型出 `getAnswer` / `getLegalAnswer`；Paper 出 `getAnswers` / `getLegalAnswers` 汇总入口；**是否取合法答案、是否包含隐藏题由业务调用决定**（D-032/D-044）。

---

## 5. 技术选型（整体层）

| 域 | 决策 | 状态 |
|---|---|---|
| Vue 兼容 | ui：Vue 2.6/2.7/3 Options API 公共子集；宿主编译 SFC 模板，包内预编译 TypeScript 逻辑；peer `vue`，不使用 vue-demi/composition-api | ✅ D-001/011 |
| UI 框架 | **不使用**第三方 UI；自研全套 | ✅ D-012 |
| 样式 | 预编译 `style.css`；库前缀 BEM；换肤 CSS 变量（含派生色） | ✅ D-015/016/022 |
| 富文本 | 换 headless（TipTap/ProseMirror 系）；四类数据通道双向兼容 | ✅ D-021；细节 → ui/DD |
| StemModel vs PM schema | 分权：呈现归 PM、逻辑归 core StemModel、HTML+blankId 桥接 | ✅ D-091 方向定（详见 core §9.1；全格式样本已具备，精确 schema 待验证） |
| 设计 token | CSS 变量 `--wj-*`，按交互状态组织；只发布 `style.css`，不承诺 IE 专用降级产物 | ✅ D-002/D-092（详见 ui §6） |
| 自适应策略 | px + CSS 变量；响应式换 token，不用 rem、不吃宿主基准 | ✅ D-093（详见 ui §6.4） |
| `visiable→visible` 内部更名 | core 内部用正确拼写 `visible`；`show`/`visiable` 是只读试卷输入，**仅 inbound 单向归一，无反向还原**（core 不回写 paperJson，D-101） | ✅ D-095（详见 core §5.1） |
| upload 契约 | event-driven `@upload`（库强制 `wjResourceUrl`）+ 资源 `resolveResourceUrl(id)` 注入 | ✅ D-096（详见 ui §8） |
| 计分 | 本期不实现；core **预留扩展位** | ✅ D-031 |


---

## 6. 验证与合入（跨包）


| 机制 | 作用 | 阶段 |
|---|---|---|
| 特征测试 | 把现状/目标行为固化成可跑断言 | Step 2 起，后续持续加厚 |
| 离线回放对拍 | core 在 Node 跑生产卷 | Step 2 单选雏形 → Step 7 全题型 |
| 题型 PR 模板 | 文件位置、测怎么写、合入门槛 | Step 5 产出 |
| **无测试护栏不得合入题型 PR** | 硬规则 | 全程 |
| 主测试工具 | core：Vitest；ui：Vue 3 + Vitest + Vue Test Utils 2 | Step 1 建基线，Step 2/3 使用 |
| 三版本消费矩阵 | Vue 2.6/2.7/3 fixture 各有独立 manifest、lockfile、安装目录和 node_modules，只安装 tarball；最终覆盖 17 题型基础冒烟与 CodingPaper 主流程 | 按阶段范围扩充；对应 PR / 发版 |
| 统一门禁 | 本地 `npm test` 快速反馈；跨平台 `npm run verify` 收口测试、当期三版本矩阵、类型、依赖模块图、现代/webpack4 入口、lint、干净构建和实际 pack 产物验证 | 每个 PR / 发版 |
| 门禁可信度 | 命令非交互、有界、确定且并行隔离；Step 1 验收和门禁变更时用临时负向样本证明测试、类型、lint、产物、依赖、消费者和发布保护能够失败 | Step 1；门禁变更时 |
| API / 依赖治理 | 正式 tarball API 基线与 SemVer 校验；manifest/lock 一致、依赖/许可证清单和有期限的安全例外；在线扫描按外部条件接入 | Step 1 建机制；首次发布前补外部项 |
| 仓库与发布保护 | 私有阶段临时模拟 Changeset 且发布命令前置失败；main 走 PR、公共变更需 Changeset、冻结文件需负责人批准；受保护 CI 凭据发布私仓 | Step 1 本地防护；远端接入后补实测 |

Vue 兼容采用两级矩阵：三个消费者不使用 workspace 提升或共享安装，只消费真实 tarball；Step 1 建立并验证包级接缝，Step 5 完成单选真实 SFC 场景，Step 7 随题型扩充，最终 17 个题型完成三版本基础冒烟，完整行为只维护 Vue 3 主测试集，CodingPaper 主流程跨三版本验证。具体工具与门禁见上表及 DD-INT-06。

---

## 10. 契约 v0（总览，已冻结）

> 分派编码门槛之一（00 §5 档 B）。本节已完成 2026-07-27 架构复评，作为后续 implementation change 的实现边界。V0 冻结不是代码冻结；字段形态、归属边界、职责划分不得随意变化，后续若必须破坏 V0，需先逐项确认，并记录原因、影响范围和迁移方式。

| 契约项 | 状态 |
|---|---|
| 包名 / 双仓结构 | 🟡 双仓、仓库名和逻辑名 `wj-core` + `wj-ui` 已定（D-097）；最终 npm 标识（含 scope）待首次正式发布前按 registry 规则确认 |
| adapters 入站管道 API | ✅ D-098 已修订：卷级入口接收宿主选择的单份 `PaperInput = string \| Readonly<RawPaperSchema>` 并自动执行 Core 默认 Adapter；库不感知 paperJson/paperCodeJson 字段名；code 保持在题型 Schema 原位置；无自定义注册 |
| upload / 资源 URL 解析注入 | ✅ D-096 已冻结：event-driven `@upload` + `resolveResourceUrl`；签名 → DD-UI-04 |
| schema 入口与码表 | ✅ 边界已冻结：`PaperInput` 入站归一；固定 17 独立题型，未知题型过滤且不动态注册；具体 TS 字段 → DD-ENG-04 |
| 答案契约 | ✅ 已冻结：`AnswerMap = questionId -> QuestionAnswer`；普通题 `answerKey -> value`；组合题 `childQuestionId -> answerKey -> value` |
| Question 答案 API | ✅ 已冻结：`getAnswer` / `getLegalAnswer` 只返回答案或 `undefined`；`getLegalAnswer` async |
| Paper/Page 答案 API | ✅ 已冻结：`getAnswers(options?)` / `getLegalAnswers(options?)` / `setAnswers(answerMap)`；`options` 为可扩展对象 |
| 隐藏题策略 | ✅ 已冻结：`HiddenAnswerPolicy = clear | keep`，默认 `clear`；只管隐藏瞬间是否清答案 |
| ui 目录与四面 props 约定 | ✅ 边界已修订：按固定题型目录 `questions/<type>/{Edit,Answer,Coding}.vue`；Answer/Preview 绑定 Question runtime，Edit 编辑 QuestionSchema Draft；CodingPaper 通过 `setPaper(PaperInput)` 创建 PaperSchema Draft，公开 Coding.vue 以 props/change 编辑 QuestionSchema；无动态题型组件注册 |
| Coding 命令与校验 | ✅ generate/clear 同步原子返回 PaperSchema且重置为未校验；validate 同步返回全量 issue；默认 30 位/字母数字下划线/8 位前缀策略并支持受限参数化；八列 Excel 全量导入保留；revealFirstIssue 独立异步定位；重复编码单向指向首次合法位置；零页合法 |
| wj-ui 发布与导出 | ✅ 单套 ESM + ES2015 混合产物：SFC 只含模板与普通 JS script；internal TS 预编译，组件值声明跨 Vue、props/events/ref 框架无关；唯一入口清单生成现代 exports、webpack4 实体 JS/types 和 CSS；Vue/Core 为经验证的必需 peer 并 external；普通运行时依赖默认 external；无桥接库、CJS、隐式样式或宿主 browserslist 继承 |
| 测试 / 对拍入口约定 | ✅ core Vitest；ui Vue 3 + Vitest + VTU2 主测试集；Vue 2.6/2.7/3 webpack + Playwright 消费矩阵；PR/发版共用 `npm run verify`；新功能和缺陷修复必须有对应测试 |
| adapters 边界（业务字段不进 core） | ✅ 已冻结：业务字段不进 core；答案出站不属于当前 adapter |

**本次冻结修订（2026-07-28）**：详细设计确认 Edit/Coding 是 Schema 编辑面而非 Answer runtime 面。影响 D-098/D-101/D-105：① paperJson/paperCodeJson 共用题型属性 normalize，code 不抽取；② Edit/Coding 输出新 Schema 给业务保存；③ QuestionBinding 只用于 Answer/Preview。迁移时删除三个面统一绑定 Question 实例的实现假设，不引入反向 adapter。

**本次冻结修订（2026-07-29）**：用户明确授权修改 D-098/D-103/D-105。原因是归一化与未知题型处理必须绑定 Core 必经入口，不能由宿主重复实现；未知题型也没有占位或扩展需求。影响范围为卷级入站、题型工厂、CodingPaper 和 Answer 空页处理。迁移方式：`Paper.init` / `CodingPaper.setPaper` 接收 `PaperInput` 并自动执行默认 Adapter；删除自定义 Adapter 注册、StubQuestion 和 UI stub；过滤未知题型但保留 Page；仅 Answer 宿主可显式调用 `paper.removeEmptyPages()`。

**本次冻结修订（2026-07-29）**：用户明确授权同步 D-001～D-004、D-010～D-011 的详细设计结论。原因是宿主没有 TypeScript SFC 编译能力，且新库不采用 vue-demi/composition-api。影响范围为 ui 发布物、Vue 兼容验证、版本发布与 CI 门禁。迁移方式：SFC 只保留模板并使用普通 JavaScript script，内部 TypeScript 预编译；三版本通过隔离消费者验证；两包独立 SemVer，以 Changesets、Release PR 和受保护 CI 发布。

**本次冻结修订（2026-07-30）**：用户明确授权同步 D-010b/D-011/D-098/D-101/D-105。原因是业务只会向库传入选定的一份完整试卷载荷，webpack4 需要实体入口，且校验计算与 UI 定位必须解耦。影响范围为卷级输入、两包发布产物、Coding 组件与公共命令。迁移方式：PaperInput 改为单载荷联合类型；两包只发 ESM 并从 `dist` 根打包；公开 Coding.vue 保留 props/change；validate 同步，定位改为独立异步命令。

**冻结治理**：Contract V0 由主导人维护；变更需通知 core / ui / adapter 各轨。V0 冻结后若发现必须破坏契约，必须补充「变更原因、影响范围、迁移方式」。

---
