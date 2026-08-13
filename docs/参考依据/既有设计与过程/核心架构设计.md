# 出题/答题重构 · 03-架构设计-core

> **✅ §2 已定稿**（2026-07-22，D-104）：目录三层 = shared / core / adapter；可按 §2 落地目录迁移。

> **本文档定位**：`wj-core` **包内**架构。回答对象模型、模块边界、公开 API、adapters 管道、事件、题型工厂。
>
> **不含**：ui 组件树、样式、富文本渲染细节、三端 webpack —— 见 `03-架构设计-ui.md` / `03-接入架构.md`。
>
> **上游**：`03-架构设计.md`（跨包）· `02-重构决策.md` · `01-现状事实.md` · 现有 `sources/wj-core/`（只读迁移参考）
>
> **原则**：架构级；类签名级细节标 DD，留给 OpenSpec / 详细设计。
>
> 状态：🟢 **架构决策已定 / Contract V0 已冻结** · 最后更新：2026-07-30（单份 PaperInput、Coding 校验与 ESM 发布契约修订）

---

## 1. 立场与演进（D-099）

| 项 | 结论 |
|---|---|
| 仓 | 根目录 `wj-core/` 承接实现；`sources/wj-core/` 只读参考（D-097）；`wj-core` 是仓库/逻辑名和 registry 接入前的私有临时 npm 基础名，最终 npm 标识待首次正式发布前确认 |
| 策略 | **保留** Paper / Page / RuleEngine / BaseQuestion / 能力模块骨架；按模块重写补齐 |
| Breaking | Contract V0 已冻结；Step 2～Step 7 若发现不可实现或不兼容问题，也必须按 breaking 处理，记录原因、影响范围和迁移方式；Phase 1 eachina 验收后 public API 进入兼容期 |
| 不一刀切 | 每段代码辩证评估（D-040）；RuleEngine 语义已对账可复用（D-024） |

**现状须立刻消掉的缺陷**：

| 缺陷 | 处置 |
|---|---|
| mitt **全局单例** | → 每 Paper 自带 emitter（D-102） |
| `factory` 未知类型返回 `{}` | → 默认 Adapter 先过滤未知题型；工厂遇到未知类型视为内部不变量错误（D-103） |
| `setStatus` 空实现 | → persistence 模块补齐 |
| 仅 1～2 种题型 | → 按 P0 切片扩到 17 |

---

## 2. 包内模块划分（最终版 · D-104 ✅ 已定）

> **定稿（2026-07-22）**：基于现有 wj-core 结构优点 + 架构讨论，最终确定如下方案。
>
> **核心原则**：
> 1. 顶层简洁（shared / core / adapter 三层）
> 2. 公共基础层（shared）零业务、零上行依赖
> 3. core 首层面向业务（paper/question/rule）
> 4. 辅助能力收敛（capabilities）
> 5. **题型相关类型统一在 schema**
> 6. **types 只放工具类型**

### 2.1 完整目录结构

```
wj-core/src/
│
├── shared/              【公共基础层】零业务依赖
│   ├── types/           # 工具类型：DeepPartial、Nullable、EventCallback...
│   ├── events/          # emitter工厂、事件基础类型
│   ├── utils/           # 纯函数工具（不含业务逻辑）
│   └── errors/          # 错误上下文辅助；公共错误分类待真实需求
│
├── core/                【核心业务层】
│   ├── schema/          # 【数据结构定义】
│   │   ├── paper.ts     # PaperSchema、PaperInput、PageData
│   │   ├── question.ts  # 17种题型的data结构（SingleChoiceData、TableData...）
│   │   ├── answer.ts    # 答案模型（IAnswer、AnswerData...）
│   │   ├── option.ts    # IOption、optionList相关结构
│   │   ├── enums.ts     # QuestionType、AnswerStatus等业务枚举
│   │   ├── normalize.ts # 归一化逻辑（show/visiable→visible 等，D-095）
│   │   └── index.ts     # 统一导出
│   │
│   ├── paper.ts         # Paper类（或 paper/Paper.ts，取决于复杂度）
│   ├── page.ts          # Page类
│   │
│   ├── question/        # 【题型模块】
│   │   ├── base/
│   │   │   ├── BaseQuestion.ts
│   │   │   ├── BaseChoiceQuestion.ts
│   │   │   └── index.ts
│   │   ├── impl/        # 17种题型实现
│   │   │   ├── single/
│   │   │   │   ├── index.ts
│   │   │   │   └── coding.ts   # 仅存在该题型真实编码字段时创建
│   │   │   ├── multiple/
│   │   │   ├── table/
│   │   │   ├── ... (17个)
│   │   │   └── index.ts
│   │   ├── factory.ts   # 固定17题型 QuestionFactory
│   │   ├── common/      # 跨题型公共能力
│   │   │   ├── blank/   # 填空约束、跨空校验
│   │   │   ├── stem/    # 题干模型（若需要）
│   │   │   ├── option/  # 选项通用逻辑
│   │   │   ├── tips/    # 提示字段处理
│   │   │   └── index.ts
│   │   └── index.ts     # ← 【统一导出】base/impl/factory/common
│   │
│   ├── rule/            # RuleEngine（核心业务逻辑）
│   │   ├── ruleEngine.ts
│   │   └── index.ts
│   │
│   ├── coding/          # 整卷编码生成、清空、校验编排
│   │   ├── internal/
│   │   │   ├── code-field.ts          # CodeRole 等内部类型
│   │   │   └── validation-context.ts  # InternalCodeRef 与占用索引
│   │   ├── generate.ts
│   │   ├── clear.ts
│   │   ├── validate.ts
│   │   └── index.ts
│   │
│   └── capabilities/    # 【辅助能力层】
│       ├── answerLog/
│       ├── clock/
│       ├── mark/
│       ├── time/
│       ├── statistics/
│       ├── shuffle/
│       ├── persistence/
│       └── index.ts
│
├── adapter/             【适配层】
│   ├── pipeline/
│   │   ├── types.ts     # PaperInput与包内步骤类型
│   │   ├── run.ts       # 固定顺序执行；无注册表
│   │   └── index.ts
│   └── defaults/        # 内置默认层
│       ├── normalizeShowVisiable.ts
│       ├── normalizeOptionList.ts
│       ├── legacyFields.ts
│       ├── filterUnsupportedQuestions.ts
│       └── index.ts
│
└── index.ts             # 顶层导出
```

### 2.2 各模块职责边界

| 模块 | 职责 | 关键输出 |
|---|---|---|
| **shared/types** | **纯工具类型**（零业务） | `DeepPartial<T>`、`Nullable<T>`、`EventCallback<T>` |
| **shared/events** | 事件总线工厂 | `createEmitter()` |
| **shared/utils** | 纯函数工具 | `deepClone`、`uuid`、字符串处理等 |
| **shared/errors** | 当前仅放错误上下文辅助；公共错误分类待真实需求 | 不预设 `CoreError`、`QuestionError` 或稳定错误码 |
| **core/schema** | **数据结构定义**（业务） | RawPaperSchema/PaperSchema、单份 PaperInput、17题型 data、枚举 |
| **core/paper** | Paper/Page 类 | `Paper`、`Page` 实例 |
| **core/question/base** | 题型基类 | `BaseQuestion`、`BaseChoiceQuestion` |
| **core/question/impl** | 17种题型实现；各题型静态编码字段和顺序 | `SingleChoice`、`MultipleChoice`、按需存在的 `<type>/coding.ts` |
| **core/question/factory** | 固定题型创建工厂 | `createQuestion()`；只接受 Adapter 输出的 17 种题型 |
| **core/question/common** | **跨题型公共能力** | blank/stem/option/tips 工具 |
| **core/rule** | 规则引擎 | `RuleEngine` |
| **core/coding** | 整卷编码操作、跨题重复索引和稳定排序 | generate/clear/validate；内部 `CodeRole` / `InternalCodeRef` 不导出 |
| **core/capabilities** | 辅助能力 | shuffle/stats/persistence 模块 |
| **adapter/pipeline** | 固定管道执行 | `normalizePaperInput()`；不提供注册表 |
| **adapter/defaults** | 内置默认层 | show/visiable→visible、optionList 归一、未知题型过滤等 |

### 2.3 schema/ 详解（数据结构的唯一真源）

**职责范围**：
- ✅ 单份原始试卷载荷与规范 Schema 定义（`RawPaperSchema`、`PaperInput`、`PaperSchema`）；paperJson/paperCodeJson 是宿主业务字段名，不进入 Core 类型
- ✅ 17种题型的 `data` 字段结构（`SingleChoiceData`、`TableQuestionData`...）
- ✅ 答案模型（`IAnswer`、内部答案结构）
- ✅ 选项、题干等公共数据结构（`IOption`、`IStem`）
- ✅ 业务枚举（`QuestionType`、`AnswerStatus`）
- ✅ 归一化逻辑（`show`/`visiable`→`visible`、老字段兜底，D-095）

**不包含**：
- ❌ 题型类的方法定义（在 `question/base/`）
- ❌ 业务逻辑实现（如 RuleEngine 的算法）
- ❌ 工具类型（在 `shared/types/`）

**示例**：
```typescript
// core/schema/question.ts
export interface IQuestionData {
  id: string
  type: QuestionType
  title: IStem
  index: string
  isMustAnswer?: boolean
  // ...
}

export interface SingleChoiceData extends IQuestionData {
  type: QuestionType.Single
  optionList: IOption[]
  showColNum?: number
  tips?: ITips
  // ...
}

export interface TableQuestionData extends IQuestionData {
  type: QuestionType.Table
  groupList: ITableGroup[]
  colWidth: ITableColWidth
  maximumCheck?: number
  // ...
}
```

### 2.4 question/common/ 详解（跨题型公共能力）

**收敛的能力**：

| 模块 | 职责 | 被哪些题型使用 |
|---|---|---|
| **blank/** | 填空约束、跨空校验 | 填空、简答、写作、绘画（题干内填空）、组合题子题... |
| **stem/** | 题干模型（StemModel、richHtml结构） | **所有题型**（每个题都有题干） |
| **option/** | 选项渲染、"其他"选项、optionList 归一 | 单选、多选、排序、判断、匹配、量表、表格... |
| **tips/** | 提示字段的富文本/纯文本处理 | 单选、多选、排序、判断、量表... |

**为什么放这里**：
- 这些能力**依赖"题目"概念存在**，不是通用工具
- 避免散落到 `shared/`（那里应该零业务）
- 避免散到 `core/` 顶层（它们是 question 的零件）
- 17种题型都引用 `common/`，避免重复实现

### 2.5 capabilities/ 详解（辅助能力收敛）

**从现有 wj-core 继承**：
- `answerLog/` - 答题行为日志
- `clock/` - 计时器
- `mark/` - 标记/小旗子
- `time/` - 时间记录
- `statistics/` - 进度统计

**新增**：
- `shuffle/` - 乱序逻辑
- `persistence/` - getStatus/setStatus

**为什么不含 rule/**：
- `rule/` 是**核心业务逻辑**（规则引擎）
- `capabilities/` 是**辅助能力**（作答过程的附加功能）
- 两者职责层次不同，分开放置

### 2.6 依赖方向（最终版）

```
shared/types/         ← 纯工具类型，被所有层引用
shared/events/
shared/utils/
shared/errors/
   ↑
   │
core/schema/         ← 数据结构定义（可能引用 shared/types）
   ↑
   ├──→ core/question/common/   ← 跨题型能力（引用 schema）
   │       ↑
   │       ├──→ core/question/base/    ← 基类（引用 schema + common）
   │       │       ↑
   │       │       └──→ core/question/impl/  ← 17种题型
   │       │
   │       └──→ core/question/factory/  ← 工厂（引用 base + impl）
   │
   ├──→ core/paper/     ← Paper类（引用 schema + question/factory）
   ├──→ core/rule/      ← RuleEngine（引用 schema + question）
   └──→ core/capabilities/  ← 辅助能力（引用 schema）

adapter/             ← 引用 core/schema + core/paper
```

**验证**：
- ✅ 无循环依赖
- ✅ shared 层纯净（零业务、零上行依赖）
- ✅ schema 作为数据定义层，被上层引用
- ✅ question 内部分层清晰（common → base → impl → factory）
- ✅ Question **不引用** Rule（符合 D-020）

### 2.7 与现有 wj-core 的映射（迁移参考）

| 现有路径 | 目标路径 | 说明 |
|---|---|---|
| `src/paper.ts` | `core/paper.ts` | 保留顶层文件（或改为 paper/Paper.ts） |
| `src/page.ts` | `core/page.ts` | 同上 |
| `src/enum/questionType.ts` | `core/schema/enums.ts` | 合并到 schema |
| `src/event/` | `shared/events/` | 移到 shared |
| `src/utils/` | `shared/utils/` | 移到 shared |
| `src/modules/rule/` | `core/rule/` | 提升到顶层 |
| `src/modules/answerLog/` | `core/capabilities/answerLog/` | 重命名域 |
| `src/modules/clock/` | `core/capabilities/clock/` | 同上 |
| `src/modules/mark/` | `core/capabilities/mark/` | 同上 |
| `src/modules/time/` | `core/capabilities/time/` | 同上 |
| `src/modules/statistics/` | `core/capabilities/statistics/` | 同上 |
| `src/question/base/` | `core/question/base/` | 保留 |
| `src/question/impl/` | `core/question/impl/` | 扩展到17个 |
| `src/question/factory.ts` | `core/question/factory.ts` | 保留 |
| （无） | `core/schema/` | 新增 |
| （无） | `core/question/common/` | 新增 |
| （无） | `core/capabilities/shuffle/` | 新增 |
| （无） | `core/capabilities/persistence/` | 新增 |
| （无） | `adapter/` | 新增 |

---

## 3. 对象模型

### 3.1 Paper（会话根 · 到 Paper 层，D-090）

**职责**：持有 Page 列表、questionMap、RuleEngine、adapters 管道结果后的运行时树、stats、persistence、**本实例 event bus**。

| 能力簇 | 说明 |
|---|---|
| 生命周期 | `create` / `init(input)`（经 adapters）/ `dispose` |
| 导航 | `currentPage` · next/prev/goToPage（页码语义；乱序后仍用稳定 pageId） |
| 跨题 | 显隐/跳转/关联（委托 RuleEngine）· 必答集（隐藏退出，D-030）· 进度 · 交卷校验 |
| 答案 | `getAnswers()` · `getLegalAnswers()`（async，聚合题型）· `setAnswers(answerMap)` 全量回填 · 收集范围（是否含隐藏题）由 **Paper API 参数 / 业务调用方**决定 |
| 题号 | 运行时计算（不依赖会重复的 `index`，F-073b） |
| 状态 | `getStatus()` / `setStatus()`（续答） |

**不负责**：DOM、上传实现、OSS、登录态、解析 `paperEntity` 业务字段。

Answer runtime 额外提供同步显式命令 `paper.removeEmptyPages(): void`。默认不调用；只删除 `questions.length === 0` 的 Page，保持其余 Page 的顺序和 `pageId`，并原子重建 pages、questionMap 等派生结构。该命令幂等，说明段落、隐藏题、非必答题等仍属于页面内容。

### 3.2 Page

**职责**：一页题目列表、本页进度/完成数、本页答案聚合。

试题组扁平化策略（现状 Page 构造里已有雏形）→ 详细设计对齐 D-043（题组 = UI 分组容器）。

### 3.3 Question

| 做 | 不做 |
|---|---|
| 自身作答；`getAnswer()` 隐藏态也可取 | 不知规则；不广播「我该不该显示」 |
| `getLegalAnswer(): Promise<…>` 只返回合法答案或 `undefined` | 不决定是否收隐藏题答案 |
| `visible` / `initialVisible` 由上层设置 | 不自己算显隐 |
| `isLeafQuestion()` 区分叶子与容器（D-043） | — |

**答案 API 约束（契约 V0）**：

- `getAnswer()` / `getLegalAnswer()` 只返回题型答案或 `undefined`。
- 不返回 `{}` 表示无答案。
- `getLegalAnswer()` 只有答案完全符合题型要求时才返回，否则返回 `undefined`。
- 题型返回的答案由题型自己保证合法；Paper 不解析题型答案内部。

**容器**：

| 类型 | 语义（D-043） |
|---|---|
| CombinationQuestion | 逻辑容器；子题有关联算；父题通常不可作答 |
| QuestionGroup | UI 分组容器；子题完全独立 |
| 嵌套 | 禁用（出题约束 + 运行时防御） |

业务 M3（试题组零需求）未裁决前，实现以现状代码 + D-043 注释为准，标为 **待业务确认**。

### 3.4 固定题型范围（D-103）

Core 只支持 D-009 确认的 17 个独立题型：

- 未知题型由默认入站 Adapter 在创建 schema/runtime 前递归过滤，不保留占位节点。
- 过滤题目不连带删除 Page；空页清理由 Answer 宿主按需显式调用 `paper.removeEmptyPages()`。
- 不提供 StubQuestion、unsupportedTypes、动态题型注册或宿主题型覆盖。
- Adapter 之后若工厂仍收到未知题型，属于内部不变量被破坏，直接抛出开发期错误。
- 支持范围内题型的字段演化由内置 Adapter 处理，不借未知题型机制兜底。

---

## 4. 答案模型与数据所有权（D-100 / D-101）

### 4.1 答案模型（契约 V0，D-100 / D-107~112）

```
宿主选择的一份 PaperInput
        │  inbound adapters
        ▼
core runtime
        │
        ▼
AnswerMap（questionId -> QuestionAnswer）
        │
        ▼
宿主提交 / 分析 / 未来独立出站层
```

- core **不**以保证「字节等于现网 answer JSON」为设计目标。
- 当前 adapters **不负责** core answers → 业务提交 payload。
- core 直接产出契约 V0 `AnswerMap`；业务若需要历史提交格式，由宿主或未来独立出站层处理。
- `selectAnswer/inputAnswer` 可作为历史结构参考，但不作为 core V0 长期答案契约。

V0 类型：

```ts
type AnswerMap = Record<QuestionId, QuestionAnswer>

type QuestionAnswer =
  | NormalQuestionAnswer
  | CombinationQuestionAnswer

type NormalQuestionAnswer = Record<AnswerKey, AnswerValue>
type CombinationQuestionAnswer = Record<ChildQuestionId, NormalQuestionAnswer>

type AnswerValue =
  | string
  | string[]
  | number
  | boolean
  | null
  | JsonObject
  | JsonArray
```

解释规则：

- 普通题：`answers[questionId][answerKey] = value`。
- 组合题：`answers[groupQuestionId][childQuestionId][answerKey] = value`。
- 答案不自说明，不带 `kind`；解释权归题型。
- `answerKey` 由题型基于现有 schema 自己确定，不新增强制 `answerSlots`，不为了答案契约修改源 schema。
- 表格/量表「答案挂在题目数据上」的现状（F-036）→ 收进题型自己的运行时答案，禁止再 mutate 宿主 JSON。

### 4.2 运行时所有权（D-101）

```
宿主传入 PaperInput ──只读快照 / 深拷贝入站──►  core 运行时树（可内部 mutate）
                                              │
                                              ✗ 不回写宿主对象
```

- init 后宿主改原 JSON **不影响**已创建的 Paper（除非再次 init）。
- ui 通过 `getRenderData()` / 受控 props / 事件更新答案，不直接改宿主输入。
- 上述约束针对 Answer runtime。Edit/Coding 不创建 Paper/Question runtime，而是在输入 Schema 的副本上形成 Schema Draft。
- Edit 与公开 Coding.vue 通过 UI `change` 输出新的 `QuestionSchema`；CodingPaper 不发公共 change，宿主通过 `getPaperSchema()` 主动读取完整 `PaperSchema`。这些都不是 core 回写宿主原对象，也不经过反向 adapter。

### 4.3 隐藏题答案策略

```ts
type HiddenAnswerPolicy = 'clear' | 'keep'
```

职责只限于：题目从 `visible=true` 变为 `visible=false` 时，运行时答案如何处理。

| 策略 | 语义 |
|---|---|
| `clear` | 隐藏时调用题型 `clearAnswer()`，默认值 |
| `keep` | 隐藏时保留题型运行时答案 |

边界：

- `HiddenAnswerPolicy` 不决定收集答案时是否包含隐藏题。
- 是否遍历隐藏题由 `paper.getAnswers/getLegalAnswers({ includeHidden })` 决定。
- 如果隐藏题答案已被 `clear` 清掉，即使业务要求 `includeHidden: true`，也尊重当前空状态。
- 显隐由 RuleEngine 计算；策略执行属于 Paper/Page 运行时编排。

### 4.4 答案加载 / 回填

```ts
paper.setAnswers(answerMap)
```

语义：

- 用于编辑回显、草稿回填、继续答题。
- 永远是全量设置 / 全量替换。
- 不设计合并答案场景。
- 未知 `questionId` / 子题 id / 题型内部 key 不进入 runtime，可返回 diagnostics。
- 加载后立即重新执行规则。
- 规则执行后，对隐藏题应用 `HiddenAnswerPolicy`，默认 `clear`。

---

## 5. adapters 入站管道（integration 域 · D-098 修正）

```
当前只定义入站管道：
  PaperInput（宿主选择的一份完整原始试卷载荷） → 固定默认层 → PaperSchema
```

```ts
type PaperInput = string | Readonly<RawPaperSchema>
```

`paperJson` 与 `paperCodeJson` 是宿主后端模型中的两个候选字段：二者都是完整试卷结构，后者只在编码位置增加字符串 `code`。宿主选择其中一份作为 `PaperInput`；Core 不读取字段名、不决定优先级，也不合并两份数据。字符串输入先反序列化一层。

| 原则 | 说明 |
|---|---|
| 默认层 | core 内置于 `adapter/defaults/`；所有卷级入口**固定按顺序自动执行** |
| 扩展 | 当前不支持自定义 Adapter；无 options、实例注册或全局注册 API |
| 纯度 | 只做 **schema 归一化**；不含业务逻辑、不做加密/压缩等对称操作 |
| 可变性 | 管道内对**拷贝**操作；不碰宿主原引用（对齐 D-101） |
| 生命周期 | 默认层粒度小，历史数据收敛后可**逐个删除** adapter |

**默认层清单**（DD-INT-03 定稿）：

| 层 | 方向 | 职责 | 依据 |
|---|---|---|---|
| `normalizeVisible` | inbound（试卷） | `show` + `visiable`（拼写错误）→ 合并归一为 core 的 **`visible`** | D-023, D-095, F-035 |
| `normalizeOptionList` | inbound（试卷） | 平铺 vs `value` 包裹 | F-074 |
| 题型属性 normalize | inbound（所有完整试卷载荷共用） | 已知版本题型属性兼容；code 若存在则保持在各题型 Schema 原位置，不抽取为独立 coding 模型 | D-098 修订 |
| `legacyMinimumCheck` 等 | inbound（试卷） | 老字段兜底 | F-034 |
| `filterUnsupportedQuestions` | inbound（试卷/编码共用） | 递归删除不在固定 17 题型集合中的题目节点；保留 Page | D-009, D-103 |

执行语义：

- `normalizePaperInput(input)` 同步执行，在完整工作副本上解析、演化、过滤和归一化；成功时返回完整 `PaperSchema`，失败时直接抛出原始错误并保留 cause。
- 未知题型过滤是正常结果，不构成失败。原始 JSON 无法解析或基础试卷结构非法才失败。
- Core 归一化函数本身无状态；调用方负责原子提交。CodingPaper 首次失败保持 empty，换卷失败保留旧 Draft、currentPageId 和 ValidationState。
- 不返回 applied/rejected、数量摘要或部分结果；当前不新增自定义错误类。

> ⚠️ 当前 adapter 只负责单份 `PaperInput → PaperSchema`。Answer 答案出站由宿主或未来独立出站层处理；Edit 和公开 Coding.vue 通过 UI change 输出 QuestionSchema，CodingPaper 由宿主调用 `getPaperSchema()` 读取 PaperSchema，均不属于 adapter 反向转换。

**D-095（`visiable → visible` 内部更名）✅ 已定（2026-07-22）**：core 是全新自有模型（D-100），**内部统一用正确拼写 `visible`**（拼写错误 `visiable` 不复刻进新代码）。

**关键澄清**：`show`/`visiable` 是**试卷题目上的显隐规则字段**，属**只读输入**——**仅 inbound 单向归一，无反向还原**。理由：
- Answer runtime **不回写宿主 paperJson**（D-101）；Edit/Coding 输出的是新的规范 Schema，也不修改输入引用。
- 当前 adapter 不处理答案出站，`visible` 不在答案里 ⇒ 不存在"还原 `visible→visiable`"这回事。
- 因此原先列的 `denormalizeVisible` / `defaultSubmitShape` 出站层是**多余的，已移出当前职责**。

F-092（显示优先时删隐藏规则条目 vs 仅运行时判定）→ **默认倾向运行时判定、不改持久化规则数据**；若未来确需清洗，作为独立显式 Core 能力重新讨论，不通过 Adapter 注册点暗改。→ DD-ENG-02。

### 5.1 adapter 是入站单向流（心智模型澄清）

> **adapter ≠ 同一份数据的"编码/解码往返"**。当前只定义宿主所选完整试卷载荷的单向归一：

```
inbound（试卷）   多版本 PaperInput ──单向──► core 规范内部模型
                 （show/visiable、平铺 vs value 包裹的 optionList、老字段…）
                 目的：把"不同版本/拼写的输入"归一成"库要求的规范形态"
                 ✗ core 不回写宿主输入（D-101）⇒ 无反向
```

- 试卷侧字段（如 `visible`）只经 inbound。
- `core answers → 业务提交 payload` 不属于当前 adapter；如业务需要历史提交格式，由宿主或未来独立出站层转换。
- 所以 `visiable → visible` 不需要反向还原：Answer runtime 不输出试卷结构；Edit/Coding 直接输出规范 Schema，出题端继续写正确字段。

---

## 6. RuleEngine（rule 域）

| 项 | 结论 |
|---|---|
| 归属 | Paper 持有实例；推模式 `activeTriggers` |
| 语义 | F-090 二十六条；0 冲突 |
| 题目 | 只被设 `visible` / `disabledOptions`；不反向依赖引擎 |
| 单向 | D-025；与 shuffle 互斥 D-036 |
| 禁用已选 | 自动取消 D-026 |

事件：`answer` → Paper → `ruleEngine.updateFromQuestion` → 可能 `rule` 事件通知 ui。

---

## 7. 事件总线（shared/events · D-102）

```
createPaper()
  └── this.events = createEmitter()   // 每实例一份，非模块单例
        ├── 'answer'
        ├── 'rule' / 'visibility'
        ├── 'progress'
        ├── 'page'
        └── …
```

- **禁止**再 `export const emitter = mitt()` 模块级单例。
- Question 通过构造注入的 `emit` / 或 Paper 包装的 `question.onAnswerChange` 上报；不 import 全局 emitter。
- 实现可选 mitt，但类型上可换成任意 Emitter；**不**强制宿主注入（保持简单）。若未来要测试替身，再加可选 inject。

---

## 8. 题型工厂（core/question · D-103）

```
createQuestion(data):
  switch type
    known & implemented → 具体类
    known & not yet     → 抛出开发期未实现错误
    unknown             → 抛出内部不变量错误
```

- 未知题型应已被默认 Adapter 过滤；工厂不再承担兼容或占位职责。
- 垂直切片可以先实现 SingleChoice（+ 必要基类），但未实现题型只允许出现在该切片的已知限制中，不得以 Stub 伪装为完整能力。
- 码表以 develop 并集 17 种为准（D-009）；`12`/`31`/`16` 边界见业务 M6。

---

## 9. 能力子模块（core/capabilities 与 core/question/common）

| 功能域 | 子模块 | 职责 | 备注 |
|---|---|---|---|
| **core/capabilities** | `answerLog/` · `clock/` · `mark/` · `time/` · `statistics/` | AnswerLog · Clock · Mark · Time · Progress | mark 事件流（D-043） |
| **core/capabilities** | `shuffle/` | 页/题/选项乱序；与规则互斥（D-036） | Q-LEG-02 → DD |
| **core/question/common** | `blank/` | 约束字段 · 跨空 · math 求值 | 无 DOM |
| **core/question/common** | `stem/` | StemModel（**逻辑真源**：blanks + 约束 + 跨空规则）；HTML 结构抽取由 ui/richtext 的固定桥接能力完成，core 默认 adapter 不依赖浏览器 DOM | ✅ D-091（方向定，schema → DD） |
| **core/schema** | `schema/` | 码表 · normalize 类型 | 与 adapter/defaults 协作 |
| **core/capabilities** | `persistence/` | getStatus / setStatus | 现状 setStatus 空 |

计分：预留扩展位，本期不实现（D-031）。

### 9.1 stem 真源分权（D-091 · 方向已定）

> **结论（2026-07-22）**：题干富文本**按关注点分权**——**呈现真源 = ProseMirror doc（ui）**，**逻辑真源 = core StemModel**，两者经 **HTML 字符串 + blankId** 契约同步。

```
┌─────────────────────────────────────────────────────┐
│ 呈现真源 = ProseMirror doc（ui/richtext）             │
│   富文本内容、格式、排版、内嵌表格、公式渲染            │
├─────────────────────────────────────────────────────┤
│ 逻辑真源 = core StemModel（core/question/common/stem，零 DOM） │
│   填空占位序列 + 每个 blank 的约束 + 跨空校验规则       │
├─────────────────────────────────────────────────────┤
│ 同步契约（桥）                                         │
│   • 持久化：HTML 字符串（后端契约，ui / inbound adapter 收口） │
│   • blankId（inputid）：两侧对齐的锚                    │
│   • HTML → StemModel 抽取在【ui/adapter 侧】（有 DOM）  │
└─────────────────────────────────────────────────────┘
```

**核心判断**：

| 谁 | 拥有什么 | 不做什么 |
|---|---|---|
| **core StemModel** | 填空/约束/跨空规则的**逻辑模型**（`blanks[]`） | **不**拥有整份富文本文档；**不**解析 HTML（守零 DOM，D-014/D-020） |
| **ui ProseMirror** | 富文本的**呈现与编辑** | **不**关心跨空校验语义 |
| **桥（ui/richtext）** | HTML ⇄ StemModel 抽取、blankId 对齐 | 固定 UI 桥接能力；core 默认入站 adapter 不依赖浏览器 DOM |

- **为什么不是 PM 单一真源**：core 会被 ui 编辑器实现绑架，违背"框架无关"。
- **为什么不是 core 单一真源**：core 零 DOM 无法完整建模富文本（等于重造 PM）。
- **HTML 解析归属**：由 ui 编辑器侧的固定桥接能力在**有 DOM 的环境**完成，把结构化 `blanks[]` 交给 core；core 默认 inbound adapter 只做零 DOM 可完成的字段归一，避免破坏 core 框架无关边界。

**为何现在只定方向、不定精确 schema**：`docs/data` 已足够支撑 V0 富文本和答案契约讨论，但 `StemModel` 的 TS 字段仍需在 DD-ENG-05 / DD-UI-03 中按实现验证定稿。

### 9.2 Coding Schema 操作与校验

**职责分布**：

- `core/question/impl/<type>/coding.ts` 只描述该题型真实存在的编码字段、稳定字段顺序、字段角色和题内校验；无编码字段的题型不创建空文件。
- `core/coding/` 按 Paper/Page/Question 稳定顺序分派题型函数，负责整卷生成、清空、跨题重复占用和结果排序。
- `CodeRole = 'normal' | 'prefix-exclusive'`、`InternalCodeRef` 和占用索引只存在于 Core 内部单次调用上下文；PaperSchema 中的 code 仍只是字符串字段。

**批量操作**：

- Core 内置唯一生成规则：按稳定 Schema 顺序把整卷所有编码字段覆盖为 `a1...aN`；不提供 provider、fill、force 或起始值配置。
- 清空操作把整卷所有编码字段覆盖为 `''`。生成和清空都在操作副本上完成，成功后由调用方原子提交；失败不改变原 Draft。
- 两个操作都同步返回完整 PaperSchema，不自动执行校验。CodingPaper 在提交后把旧 ValidationState 重置为“未校验”。

**校验规则**：

1. 同一字段依次执行必填、格式、精确重复、前缀重复，命中后短路。
2. 只有通过自身规则的值才进入占用索引；第一个合法值占用，后续重复位置报错，首次位置不反向报错。
3. 精确重复优先。完整值不同但指定长度前缀相同，且当前值或已占用值至少一个角色为 `prefix-exclusive` 时，后出现位置报前缀重复。
4. 重复 issue 的 `duplicateOf` 指向首次合法占用位置；若 N 个位置都是同一合法编码，产生 N-1 条 issue，全部指向第一处。

默认策略为最大长度 30、字符集 `[A-Za-z0-9_]`、前缀重复长度 8。所有产品默认共用该策略，但可信产品配置可通过可选 `CodingPolicy` 覆盖策略参数，避免策略变化必须紧急发布 Core：

```ts
type CodingFormatPolicy =
  | {
      pattern?: undefined
      maxLength?: number
    }
  | {
      pattern: RegExp
      message: string
      maxLength?: never
    }

interface CodingPolicy {
  format?: CodingFormatPolicy
  duplicate?: {
    prefixLength?: number
  }
}
```

- 未传策略时使用 Core 默认值；默认格式路径只允许覆盖最大长度。
- 自定义正则必须完整表达格式和长度，优先于默认格式并忽略 `maxLength`；Core 按整串匹配，拒绝带 `g` / `y` 的有状态正则。必填仍独立且先执行。
- `prefixLength` 是重复规则参数，必须为正安全整数；它不属于格式正则。
- 参数化不开放算法、规则顺序、`CodeRole`、Schema 遍历、占用方式或 issue 结构。卷级和题级校验入口均可接收相同的可选策略；`CodingPaper` 未配置时使用默认策略。

**编码模板结构化数据**：

Core 不依赖 `xlsx`、浏览器文件 API 或下载能力，只处理现有 Excel 所表达的八列结构化行：

```ts
interface CodingWorkbookRow {
  readonly 题号: string | number
  readonly 变量名: string
  readonly 题型: string
  readonly 题干: string
  readonly 选项或子题: string
  readonly 题目ID: string | number
  readonly 编码ID: string | number
  readonly 编码顺序: string | number
}
```

- 导出按现有题型字段映射生成一字段一行的数据；“变量名”是编码值，“题目ID + 编码ID”优先定位字段，“编码顺序”用于没有稳定编码 ID 的结构回退。描述列不参与编码值匹配。
- 导入是全量替换：当前 Schema 中存在、导入行中缺少的题目或编码字段统一清空；未知题目 ID 的额外行忽略。表格和清单等嵌套结构也必须遵守该语义。
- 导入在操作副本上完成。结构或内部不变量失败时丢弃副本，不允许部分提交；能定位但内容违反编码规则的值仍写入 Draft，随后由统一校验报告，不把非法内容误判为结构导入失败。
- 八列表头、文件类型、工作表和下载命名属于 UI/宿主文件层契约；Core 只暴露结构化行的生成与应用能力。

```ts
type CodingPath = readonly (string | number)[]
type CodingPaths = readonly [CodingPath, ...CodingPath[]]

interface CodingIssueReference {
  pageId?: string
  questionId: string
  path: CodingPath
}

interface CodingIssueBase {
  pageId?: string
  questionId: string
  paths: CodingPaths
  message: string
}

interface RequiredCodeIssue extends CodingIssueBase {
  rule: 'required-code'
}

interface InvalidCodeFormatIssue extends CodingIssueBase {
  rule: 'invalid-code-format'
}

interface DuplicateCodeIssue extends CodingIssueBase {
  rule: 'duplicate-code'
  duplicateOf: CodingIssueReference
}

interface DuplicateCodePrefixIssue extends CodingIssueBase {
  rule: 'duplicate-code-prefix'
  duplicateOf: CodingIssueReference
}

type CodingIssue =
  | RequiredCodeIssue
  | InvalidCodeFormatIssue
  | DuplicateCodeIssue
  | DuplicateCodePrefixIssue

type CodingRule = CodingIssue['rule']
type PaperCodingIssue = CodingIssue & { pageId: string }

interface CodingValidationResult<Issue extends CodingIssue = CodingIssue> {
  valid: boolean
  issues: readonly Issue[]
}
```

- `paths` 与 `duplicateOf.path` 分别相对各自 `questionId` 的规范 QuestionSchema，数组下标从 0 开始并落到具体 code 字符串；`questionId` 对普通题和嵌套子题都必需。
- issue 顺序固定为页面顺序、题目顺序、嵌套深度优先且父级在前、题型 coding.ts 字段顺序；规则优先级只解决同一字段的冲突。
- `valid === (issues.length === 0)`；Core 返回最终 `message`，当前不增加 `params`、`scope`、`conflicts` 或 `order`。

---

## 10. 公开 API 面（契约 v0）

宿主 / `wj-ui` 主要依赖：

```ts
// 创建
createPaper(): Paper
normalizePaperInput(input: PaperInput): PaperSchema

// Coding Schema 纯函数
generatePaperCodes(paper: Readonly<PaperSchema>): PaperSchema
clearPaperCodes(paper: Readonly<PaperSchema>): PaperSchema
validatePaperCodes(paper: Readonly<PaperSchema>): CodingValidationResult<PaperCodingIssue>

// Paper
paper.init(input: PaperInput): void          // 自动执行固定 inbound 管道
paper.removeEmptyPages(): void          // Answer 宿主显式调用；默认不执行
paper.getAnswers(opts?: GetAnswersOptions): AnswerMap
paper.getLegalAnswers(opts?: GetAnswersOptions): Promise<AnswerMap>
paper.setAnswers(answerMap): void | SetAnswersResult
paper.getStatus() / setStatus()
paper.events.on / off

// 题型（ui 绑定）
export { BaseQuestion, SingleChoice, … }
```

V0 冻结的 options 形态：

```ts
interface GetAnswersOptions {
  includeHidden?: boolean
  signal?: AbortSignal
  timeout?: number
  concurrency?: number
}
```

Step 2 单选范围可只实现 `includeHidden`；`signal` / `timeout` / `concurrency` 是为了避免后续给异步 `getLegalAnswers` 增加破坏性参数。

**不导出**：RuleEngine 内部结构（可导出类型供测试）；Adapter 注册 API、默认 Adapter 步骤、题型注册表、`CodeRole`、`InternalCodeRef` 和重复占用索引。

发布包只包含 ESM + ES2015 的 `.js`、`.js.map` 和 `.d.ts`；`dist/`、tarball 和临时消费者不提交，门禁从空目录构建并用 `npm pack --json` 检查实际清单。源码侧唯一公共入口清单生成现代 exports、webpack4 实体入口和对应声明；相对 import 使用 `.js` 扩展名，不提供 CJS/require。Core 声明不引用 Vue、DOM 或 UI 类型，并按最低/当前 TypeScript 版本解析。运行时依赖默认 external，内联必须显式 allowlist；Core 以尽量零第三方运行时依赖为目标。`sideEffects: false`；`.js.map` 包含 `sourcesContent`、使用有效相对源路径且不泄露本机绝对路径；不发布 `.d.ts.map`。Node 24 只约束源码开发环境，发布 manifest 不携带开发期 engines。

manifest 与 lockfile 必须一致并由 `npm ci` 复现；依赖变更记录必要性、分类、体积、许可证和替代方案，实际安装图与 tarball 运行时图生成依赖/许可证清单。在线漏洞和公司许可证规则按真实条件启用；未知许可证或未经处置的公开发布阻塞项不得被忽略，也不得在离线时伪造扫描通过。

每次正式发布从实际 Core tarball 保存机器可读公共 API 基线，后续结合导出/声明差异、行为契约测试与 Changeset 校验 SemVer；首次发布前只验证机制，不伪造历史基线。包内 README 只描述当前已实现的安装、ESM 导入、公开子路径、输入输出和框架无关边界，示例路径由隔离消费者使用；CHANGELOG 由 Changesets 生成。法律信息未获批时使用 `UNLICENSED`，未知 repository 或支持信息不写占位值。

Step 1 只提供工程接缝所需的最小 Core 入口，不以占位 Schema、题型或引擎 API 冒充已实现契约。`verify` 必须非交互、有界、确定并安全清理；Step 1 验收和门禁变化时，以临时负向样本证明类型、产物、依赖、入口、消费者和发布保护错误能够失败。

---

## 11. 与现状文件的映射（按功能域迁入）

| 现状 | 目标功能域 / 路径 |
|---|---|
| `src/paper.ts` | `core/paper.ts` 或 `core/paper/` |
| `src/page.ts` | `core/page.ts` 或 `core/page/` |
| `src/event/index.ts`（单例） | `shared/events/`；**删除单例** |
| `src/question/*` | `core/question/`（固定 17 型；未知题型在入站过滤） |
| `src/modules/rule/*` | `core/rule/` |
| `src/modules/{clock,mark,time,answerLog,statistics}` | `core/capabilities/{clock,mark,time,answerLog,statistics}/` |
| `src/enum/questionType.ts` | `core/schema/` 或 `shared/types/`（DD 定） |
| （无） | `adapter/` · `core/question/common/blank` · `core/question/common/stem` · `core/capabilities/shuffle` · `core/capabilities/persistence` |

---

## 12. core 侧 DD 索引（摘自整体 §7）

| ID | 名称 | 阶段 | 状态 |
|---|---|---|---|
| DD-ENG-01 | RuleEngine 推模式 | Step 2 单选必要语义；Step 7 扩面 | ⬜ |
| DD-ENG-02 | F-092 改数据 vs 改判定（默认：运行时判定） | Step 2 | ⬜ |
| DD-ENG-03 | Paper/Page/Question API 签名 | Step 2 单选范围；Step 7 按证据修订 | ⬜ |
| DD-ENG-04 | schema + normalize | Step 2 单选范围；Step 7 全题型 | ⬜ |
| DD-ENG-05 | blank / 跨空 | Step 7 文本与输入类批次 | ⬜ |
| DD-ENG-06 | shuffle / stats / persistence | Step 7 对应能力批次 | ⬜ |
| DD-ENG-07 | 组合题 bug 修法 | Step 7 容器类批次 | ⬜ |
| DD-INT-03 | PaperInput 归一化入口 + 默认层清单 + 固定顺序 | Step 2 单选；Step 7 扩面 | ⬜ |
| Coding Core | 生成、清空、校验、策略与 Excel 结构化处理 | Step 3 单份 UI 详细设计的跨层模块 | ⬜ |
| D-091 | StemModel vs PM 真源 | Step 4 富文本 | ✅ 方向已定（§9.1）；精确 schema 待验证 |

---

## 13. 本轮已确认的 core 决策（2026-07-21）

| # | 结论 |
|---|---|
| **D-099** | 根目录 `wj-core/` 承接实现；`sources/wj-core/` 只读参考；Contract V0 后 breaking 必须记录原因、影响范围和迁移方式 |
| **D-100** | core 产出契约 V0 `AnswerMap`；当前 adapters 不负责答案出站 |
| **D-101** | Answer 自有运行时树，可内部 mutate、不回写宿主输入；Edit 和公开 Coding.vue 通过 change 输出 QuestionSchema；CodingPaper 持有 PaperSchema Draft且不发公共 change，宿主通过 `getPaperSchema()` 主动读取 |
| **D-102** | 每 Paper 实例自带 emitter |
| **D-103** | 未知题型由默认 Adapter 过滤；固定 17 题型，无 Stub、无动态注册；过滤后保留 Page |
| **D-104** | ✅ **已定**（2026-07-22）：目录三层 = **shared / core / adapter**；core 首层面向业务（paper/page/question/rule/schema）+ capabilities 收敛辅助；跨题型能力收敛 question/common（见 §2） |

→ 同步登记于 `03-架构设计.md` §8.2。

---

## 14. Core 侧 DD 与后续项

| # | 议题 | 备注 |
|---|---|---|
| ~~C-1~~ | ✅ 答案 TypeScript 形态 | 已冻结：`questionId -> answerKey -> value`；组合题 `childQuestionId -> answerKey -> value` |
| ~~C-2~~ | ✅ `getAnswers` 默认是否跳过 hidden | 已冻结：默认不包含隐藏题，`includeHidden` 可覆盖 |
| ~~C-3~~ | ✅ 编码手册字段边界（2026-07-30 修订） | CodingPaper 接收宿主选择的单份 `PaperInput` 并自动执行默认 normalize；code 保持在题型 Schema 原位置，不进入 AnswerMap；公开 Coding.vue 通过 change 输出题级 Schema，宿主通过 `getPaperSchema()` 读取整卷 Schema |
| ~~C-4~~ | D-091 StemModel 真源 | ✅ 方向已定（§9.1）：呈现归 PM、逻辑归 core StemModel、HTML+blankId 桥接 |
| C-5 | 目录迁移：一次到位 vs 过渡 alias | 工程 DD（D-104 已定，见 §2） |

阶段说明：Step 2 只完成单选题 Core。Step 7 扩展其他题型时可以基于测试证据修订公共 Core 细节，但必须回写本设计并回归单选题及此前全部题型。

---

## 15. 变更记录

- **2026-07-30**：完成架构与 Step 1 讨论映射复核：补齐 Core 的依赖/许可证清单、tarball API 基线、README/CHANGELOG/法律元数据、门禁自检和“无虚假业务占位 API”约束；正式设计完整性仍由 Step 1 追踪矩阵证明。
- **2026-07-30**：同步架构完整性评审第 4 组：Core 入口同时满足现代 ESM 与 webpack4 实体解析；声明保持 UI/DOM 无关；运行时依赖默认 external 并纳入模块图校验。
- **2026-07-30**：同步架构完整性评审第 3 组：发布门禁改为干净构建与实际 pack 清单；Node 24 不进入发布 engines；sourcemap 校验相对路径；删除尚无真实分类需求的 `CoreError` / `QuestionError` 预设。
- **2026-07-30**：同步架构完整性评审第 2 组：`wj-core` 仅是当前仓库/逻辑名和私有临时 npm 基础名；最终 npm 标识在首次正式发布前确认，Core tarball 是 UI 正式跨包门禁的输入。
- **2026-07-30**：经用户明确授权修订 D-010b/D-011/D-098/D-101/D-105。PaperInput 改为单份完整原始载荷；新增 `core/coding` 与 `core/question/impl/<type>/coding.ts` 的职责边界、单向重复规则和 CodingIssue 路径顺序；Core 发布物收敛为从 `dist` 根打包的 ESM。校验纯函数保持同步，DOM 定位不进入 Core。
- **2026-07-29**：经用户明确授权修订 D-098/D-103。卷级入口统一接收 `PaperInput` 并执行固定默认 Adapter；删除用户 Adapter 注册、StubQuestion、unsupportedTypes；未知题型过滤但保留 Page；Answer Paper 增加默认不调用的 `removeEmptyPages()`。归一化在工作副本上同步完成，失败时由调用方保持原状态。
- **2026-07-28**：详细设计修订数据所有权。① `CorePaperDraft` 收敛为 `PaperSchema`；② paperJson/paperCodeJson 共用题型属性 normalize，code 不抽取；③ Answer 使用 runtime，Edit/Coding 使用 Schema Draft 并由 UI 输出新 Schema；④ adapter 仍只负责入站，不增加反向转换。
- **2026-07-24**：回填契约 V0 冻结稿。① 答案模型改为 `AnswerMap = questionId -> QuestionAnswer`，普通题 `answerKey -> value`，组合题 `childQuestionId -> answerKey -> value`；否定 `selectAnswer/inputAnswer` 作为长期契约。② adapters 修正为当前仅入站 `paperJson/paperCodeJson → core schema`，答案出站 API 移出当前 adapter 职责。③ 新增 `HiddenAnswerPolicy = clear | keep`、`paper.setAnswers`、`paper.getLegalAnswers` 边界。
- **2026-07-22（续 3）**：D-095 澄清：`show`/`visiable` 是只读试卷输入，只需 inbound 单向归一为 `visible`；core 不回写 paperJson，因此无反向还原。
- **2026-07-22（续 2）**：D-095 定稿（§5）——core 内部统一用正确拼写 **`visible`**（不复刻现网拼写错误 `visiable`）。同步更新 §2 目录注释、schema 详解措辞。
- **2026-07-22（续）**：D-091 方向定稿（新增 §9.1）——题干富文本按关注点分权：呈现真源 = ProseMirror doc（ui）、逻辑真源 = core StemModel、经 HTML+blankId 桥接；HTML 解析在 ui/adapter 侧（守零 DOM）；精确 schema 留 DD-ENG-05/DD-UI-03（样本补齐后定稿）。同步清理此前未定状态标记（均已定稿）；修复 §2.6/§2.7 误追加到文末的位置错乱。
- **2026-07-22**：D-104 定稿 - 最终目录结构确定为 shared/core/adapter 三层；schema 统一管理所有题型data结构；shared/types 只放工具类型；question/common 收敛跨题型能力（blank/stem/option/tips）；capabilities 收敛辅助能力；factory 保留；question/index.ts 统一导出。新增 §2.3~2.7（schema详解、common详解、capabilities详解、依赖方向、迁移映射）。
- **2026-07-21（续 2）**：当时曾将包内模块划分降级为未定稿状态；2026-07-22 已由 D-104 重新定稿。
- **2026-07-21（续）**：**D-104** 模块按功能域收敛（§2 重写）；原 12 平级目录收拢为 7 域。
- **2026-07-21**：初稿。落盘 D-099～D-103；对象模型、adapters、事件、factory、API 面与现状映射。
