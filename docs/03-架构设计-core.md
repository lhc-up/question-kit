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
> 状态：🟢 **架构决策已定 / Contract V0 已冻结** · 最后更新：2026-07-27（架构复评通过；剩类签名级细节留 DD/OpenSpec）

---

## 1. 立场与演进（D-099）

| 项 | 结论 |
|---|---|
| 仓 | 根目录 `wj-core/` 承接实现；`sources/wj-core/` 只读参考（D-097；包名仍为 `wj-core`） |
| 策略 | **保留** Paper / Page / RuleEngine / BaseQuestion / 能力模块骨架；按模块重写补齐 |
| Breaking | Contract V0 已冻结；P0-0 若发现不可实现或不兼容问题，也必须按 breaking 处理，记录原因、影响范围和迁移方式；Phase 1 eachina 验收后 public API 进入兼容期 |
| 不一刀切 | 每段代码辩证评估（D-040）；RuleEngine 语义已对账可复用（D-024） |

**现状须立刻消掉的缺陷**：

| 缺陷 | 处置 |
|---|---|
| mitt **全局单例** | → 每 Paper 自带 emitter（D-102） |
| `factory` 未知类型返回 `{}` | → StubQuestion（D-103） |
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
│   └── errors/          # 错误基类
│
├── core/                【核心业务层】
│   ├── schema/          # 【数据结构定义】
│   │   ├── paper.ts     # CorePaperDraft、RawPaperInput、PageData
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
│   │   │   ├── single.ts
│   │   │   ├── multiple.ts
│   │   │   ├── table.ts
│   │   │   ├── ... (17个)
│   │   │   └── index.ts
│   │   ├── factory.ts   # QuestionFactory + StubQuestion处理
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
│   │   ├── types.ts     # Adapter接口定义
│   │   ├── registry.ts  # 注册与执行
│   │   └── index.ts
│   └── defaults/        # 内置默认层
│       ├── normalizeShowVisiable.ts
│       ├── normalizeOptionList.ts
│       ├── legacyFields.ts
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
| **shared/errors** | 错误基类 | `CoreError`、`QuestionError` |
| **core/schema** | **数据结构定义**（业务） | paperJson接口、17题型data结构、枚举、normalize |
| **core/paper** | Paper/Page 类 | `Paper`、`Page` 实例 |
| **core/question/base** | 题型基类 | `BaseQuestion`、`BaseChoiceQuestion` |
| **core/question/impl** | 17种题型实现 | `SingleChoice`、`MultipleChoice`... |
| **core/question/factory** | 题型创建工厂 | `createQuestion()`、`StubQuestion` |
| **core/question/common** | **跨题型公共能力** | blank/stem/option/tips 工具 |
| **core/rule** | 规则引擎 | `RuleEngine` |
| **core/capabilities** | 辅助能力 | shuffle/stats/persistence 模块 |
| **adapter/pipeline** | 管道注册与执行 | `Adapter` 接口、注册表 |
| **adapter/defaults** | 内置默认层 | show/visiable→visible 归一（D-095）、optionList归一等 |

### 2.3 schema/ 详解（数据结构的唯一真源）

**职责范围**：
- ✅ paperJson 的接口定义（`CorePaperDraft`、`RawPaperInput`）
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

### 3.4 StubQuestion（D-103）

未知 / 本期未实现题型：

- 保留 id/type/raw 快照供 ui 占位
- `isStatisticable = false`；不进入必答集
- `getAnswer` / `getLegalAnswer` 返回 `undefined`（不参与答案收集）
- init **不抛**；Paper 可暴露 `unsupportedTypes: number[]` 警告列表

---

## 4. 答案模型与数据所有权（D-100 / D-101）

### 4.1 答案模型（契约 V0，D-100 / D-107~112）

```
业务 paperJson / paperCodeJson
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
宿主传入 paperJson  ──只读快照 / 深拷贝入站──►  core 运行时树（可内部 mutate）
                                              │
                                              ✗ 不回写宿主对象
```

- init 后宿主改原 JSON **不影响**已创建的 Paper（除非再次 init）。
- ui 通过 `getRenderData()` / 受控 props / 事件更新答案，不直接改 paperJson。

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
register 顺序：
  [默认₁][默认₂]…[默认ₙ]  →  [用户₁]…[用户ₘ]

当前只定义入站管道：
  RawPaperInput（paperJson / paperCodeJson） → CorePaperDraft
```

| 原则 | 说明 |
|---|---|
| 默认层 | core 内置于 `adapter/defaults/`；**固定顺序，用户不可插入**；无相互依赖 |
| 用户层 | `createPaper({ adapters })`；默认层固定先执行，用户层固定后执行；用户层内部按注册顺序执行 |
| 纯度 | 只做 **schema 归一化**；不含业务逻辑、不做加密/压缩等对称操作 |
| 可变性 | 管道内对**拷贝**操作；不碰宿主原引用（对齐 D-101） |
| 生命周期 | 默认层粒度小，历史数据收敛后可**逐个删除** adapter |

**默认层清单**（DD-INT-03 定稿）：

| 层 | 方向 | 职责 | 依据 |
|---|---|---|---|
| `normalizeVisible` | inbound（试卷） | `show` + `visiable`（拼写错误）→ 合并归一为 core 的 **`visible`** | D-023, D-095, F-035 |
| `normalizeOptionList` | inbound（试卷） | 平铺 vs `value` 包裹 | F-074 |
| `normalizeCodes` | inbound（编码面） | `paperCodeJson` 编码三种形态归一；输出 coding 面规范化读模型，不进入通用 AnswerMap，不反写原始 `paperCodeJson` | F-079 |
| `legacyMinimumCheck` 等 | inbound（试卷） | 老字段兜底 | F-034 |
> ⚠️ 当前 adapter 只负责 `paperJson/paperCodeJson → core schema`。答案出站由宿主或未来独立出站层处理，不属于本期 adapter。

**D-095（`visiable → visible` 内部更名）✅ 已定（2026-07-22）**：core 是全新自有模型（D-100），**内部统一用正确拼写 `visible`**（拼写错误 `visiable` 不复刻进新代码）。

**关键澄清**：`show`/`visiable` 是**试卷题目上的显隐规则字段**，属**只读输入**——**仅 inbound 单向归一，无反向还原**。理由：
- core **不回写宿主 paperJson**（D-101）；后端的 paperJson 是权威源，core 不负责回存试卷结构。
- 当前 adapter 不处理答案出站，`visible` 不在答案里 ⇒ 不存在"还原 `visible→visiable`"这回事。
- 因此原先列的 `denormalizeVisible` / `defaultSubmitShape` 出站层是**多余的，已移出当前职责**。

F-092（显示优先时删隐藏规则条目 vs 仅运行时判定）→ **默认倾向运行时判定、不改持久化规则数据**；若需「清洗层」则作为**显式可选**默认 adapter，不暗改。→ DD-ENG-02。

### 5.1 adapter 是入站单向流（心智模型澄清）

> **adapter ≠ 同一份数据的"编码/解码往返"**。当前只定义试卷/编码输入的单向归一：

```
inbound（试卷）   多版本 paperJson ──单向──► core 规范内部模型
                 （show/visiable、平铺 vs value 包裹的 optionList、老字段…）
                 目的：把"不同版本/拼写的输入"归一成"库要求的规范形态"
                 ✗ core 不回写 paperJson（D-101）⇒ 无反向
```

- 试卷侧字段（如 `visible`）只经 inbound。
- `core answers → 业务提交 payload` 不属于当前 adapter；如业务需要历史提交格式，由宿主或未来独立出站层转换。
- 所以「core 内部把 `visiable` 纠正为 `visible`」**不需要**在任何出站流程再还原——试卷结构根本不回传（D-101）。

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
    known & not yet     → StubQuestion(reason: 'not_implemented')
    unknown             → StubQuestion(reason: 'unknown_type')
```

- 垂直切片：先实现 SingleChoice（+ 必要基类）；其余 Stub。
- 码表以 develop 并集 17 种为准（D-009）；`12`/`31`/`16` 边界见业务 M6。

---

## 9. 能力子模块（core/capabilities 与 core/question/common）

| 功能域 | 子模块 | 职责 | 备注 |
|---|---|---|---|
| **core/capabilities** | `answerLog/` · `clock/` · `mark/` · `time/` · `statistics/` | AnswerLog · Clock · Mark · Time · Progress | mark 事件流（D-043） |
| **core/capabilities** | `shuffle/` | 页/题/选项乱序；与规则互斥（D-036） | Q-LEG-02 → DD |
| **core/question/common** | `blank/` | 约束字段 · 跨空 · math 求值 | 无 DOM |
| **core/question/common** | `stem/` | StemModel（**逻辑真源**：blanks + 约束 + 跨空规则）；HTML 结构抽取在 ui/richtext 或宿主 adapter 侧，core 默认 adapter 不依赖浏览器 DOM | ✅ D-091（方向定，schema → DD） |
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
| **桥（ui/宿主 adapter）** | HTML ⇄ StemModel 抽取、blankId 对齐 | core 默认入站 adapter 不依赖浏览器 DOM |

- **为什么不是 PM 单一真源**：core 会被 ui 编辑器实现绑架，违背"框架无关"。
- **为什么不是 core 单一真源**：core 零 DOM 无法完整建模富文本（等于重造 PM）。
- **HTML 解析归属**：由 ui 编辑器侧或宿主 adapter 在**有 DOM 的环境**完成，把结构化 `blanks[]` 交给 core；core 默认 inbound adapter 只做零 DOM 可完成的字段归一，避免破坏 core 框架无关边界。

**为何现在只定方向、不定精确 schema**：`docs/data` 已足够支撑 V0 富文本和答案契约讨论，但 `StemModel` 的 TS 字段仍需在 DD-ENG-05 / DD-UI-03 中按实现验证定稿。

---

## 10. 公开 API 面（契约 v0）

宿主 / `wj-ui` 主要依赖：

```ts
// 创建
createPaper(options?: { adapters?: Adapter[] }): Paper

// Paper
paper.init(raw: unknown): void          // 经 inbound 管道
paper.use(adapter: Adapter): this       // 注册用户层（init 前）
paper.getAnswers(opts?: GetAnswersOptions): AnswerMap
paper.getLegalAnswers(opts?: GetAnswersOptions): Promise<AnswerMap>
paper.setAnswers(answerMap): void | SetAnswersResult
paper.getStatus() / setStatus()
paper.events.on / off
paper.unsupportedTypes                  // Stub 汇总

// 题型（ui 绑定）
export { BaseQuestion, SingleChoice, …, StubQuestion }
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

P0-0 可只实现 `includeHidden`；`signal` / `timeout` / `concurrency` 是为了避免后续给异步 `getLegalAnswers` 增加破坏性参数。

**不导出**：RuleEngine 内部结构（可导出类型供测试）；默认 adapter 实现可具名导出便于测试/复用。

---

## 11. 与现状文件的映射（按功能域迁入）

| 现状 | 目标功能域 / 路径 |
|---|---|
| `src/paper.ts` | `core/paper.ts` 或 `core/paper/` |
| `src/page.ts` | `core/page.ts` 或 `core/page/` |
| `src/event/index.ts`（单例） | `shared/events/`；**删除单例** |
| `src/question/*` | `core/question/`（扩 17 型 + stub） |
| `src/modules/rule/*` | `core/rule/` |
| `src/modules/{clock,mark,time,answerLog,statistics}` | `core/capabilities/{clock,mark,time,answerLog,statistics}/` |
| `src/enum/questionType.ts` | `core/schema/` 或 `shared/types/`（DD 定） |
| （无） | `adapter/` · `core/question/common/blank` · `core/question/common/stem` · `core/capabilities/shuffle` · `core/capabilities/persistence` |

---

## 12. core 侧 DD 索引（摘自整体 §7）

| ID | 名称 | 状态 |
|---|---|---|
| DD-ENG-01 | RuleEngine 推模式实现设计 | ⬜ |
| DD-ENG-02 | F-092 改数据 vs 改判定（默认：运行时判定） | ⬜ |
| DD-ENG-03 | Paper/Page/Question API 签名 | ⬜ |
| DD-ENG-04 | schema + normalize | ⬜ |
| DD-ENG-05 | blank / 跨空 | ⬜ |
| DD-ENG-06 | shuffle / stats / persistence | ⬜ |
| DD-ENG-07 | 组合题 bug 修法 | ⬜ |
| DD-INT-03 | adapters 管道 API + 默认层清单 | ⬜ |
| D-091 | StemModel vs PM 真源 | ✅ 方向已定（§9.1）；全格式样本已具备，精确 schema → DD-ENG-05 / DD-UI-03 验证 |

---

## 13. 本轮已确认的 core 决策（2026-07-21）

| # | 结论 |
|---|---|
| **D-099** | 根目录 `wj-core/` 承接实现；`sources/wj-core/` 只读参考；Contract V0 后 breaking 必须记录原因、影响范围和迁移方式 |
| **D-100** | core 产出契约 V0 `AnswerMap`；当前 adapters 不负责答案出站 |
| **D-101** | 自有运行时树，可内部 mutate；不回写宿主 paperJson |
| **D-102** | 每 Paper 实例自带 emitter |
| **D-103** | 未知/未实现题型 → StubQuestion |
| **D-104** | ✅ **已定**（2026-07-22）：目录三层 = **shared / core / adapter**；core 首层面向业务（paper/page/question/rule/schema）+ capabilities 收敛辅助；跨题型能力收敛 question/common（见 §2） |

→ 同步登记于 `03-架构设计.md` §8.2。

---

## 14. Core 侧 DD 与后续项

| # | 议题 | 备注 |
|---|---|---|
| ~~C-1~~ | ✅ 答案 TypeScript 形态 | 已冻结：`questionId -> answerKey -> value`；组合题 `childQuestionId -> answerKey -> value` |
| ~~C-2~~ | ✅ `getAnswers` 默认是否跳过 hidden | 已冻结：默认不包含隐藏题，`includeHidden` 可覆盖 |
| ~~C-3~~ | ✅ 编码手册字段边界 | `paperCodeJson` 由 inbound adapter 归一；core schema 可承载 coding 面规范化读模型；编码字段不进入通用 AnswerMap，不反写原始 `paperCodeJson` |
| ~~C-4~~ | D-091 StemModel 真源 | ✅ 方向已定（§9.1）：呈现归 PM、逻辑归 core StemModel、HTML+blankId 桥接 |
| C-5 | 目录迁移：一次到位 vs 过渡 alias | 工程 DD（D-104 已定，见 §2） |

---

## 15. 变更记录

- **2026-07-24**：回填契约 V0 冻结稿。① 答案模型改为 `AnswerMap = questionId -> QuestionAnswer`，普通题 `answerKey -> value`，组合题 `childQuestionId -> answerKey -> value`；否定 `selectAnswer/inputAnswer` 作为长期契约。② adapters 修正为当前仅入站 `paperJson/paperCodeJson → core schema`，答案出站 API 移出当前 adapter 职责。③ 新增 `HiddenAnswerPolicy = clear | keep`、`paper.setAnswers`、`paper.getLegalAnswers` 边界。
- **2026-07-22（续 3）**：D-095 澄清：`show`/`visiable` 是只读试卷输入，只需 inbound 单向归一为 `visible`；core 不回写 paperJson，因此无反向还原。
- **2026-07-22（续 2）**：D-095 定稿（§5）——core 内部统一用正确拼写 **`visible`**（不复刻现网拼写错误 `visiable`）。同步更新 §2 目录注释、schema 详解措辞。
- **2026-07-22（续）**：D-091 方向定稿（新增 §9.1）——题干富文本按关注点分权：呈现真源 = ProseMirror doc（ui）、逻辑真源 = core StemModel、经 HTML+blankId 桥接；HTML 解析在 ui/adapter 侧（守零 DOM）；精确 schema 留 DD-ENG-05/DD-UI-03（样本补齐后定稿）。同步清理此前未定状态标记（均已定稿）；修复 §2.6/§2.7 误追加到文末的位置错乱。
- **2026-07-22**：D-104 定稿 - 最终目录结构确定为 shared/core/adapter 三层；schema 统一管理所有题型data结构；shared/types 只放工具类型；question/common 收敛跨题型能力（blank/stem/option/tips）；capabilities 收敛辅助能力；factory 保留；question/index.ts 统一导出。新增 §2.3~2.7（schema详解、common详解、capabilities详解、依赖方向、迁移映射）。
- **2026-07-21（续 2）**：当时曾将包内模块划分降级为未定稿状态；2026-07-22 已由 D-104 重新定稿。
- **2026-07-21（续）**：**D-104** 模块按功能域收敛（§2 重写）；原 12 平级目录收拢为 7 域。
- **2026-07-21**：初稿。落盘 D-099～D-103；对象模型、adapters、事件、factory、API 面与现状映射。
