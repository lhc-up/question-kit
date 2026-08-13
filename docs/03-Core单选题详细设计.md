# 03 Core 单选题详细设计

> 状态：Step 2 设计进行中；问题 1-5 已确认并完成第一批落盘，尚未冻结。

本文档是 Step 2 Core（单选题）阶段的正式详细设计。正文按设计对象组织；已确认问题保留在末尾“决策追踪表”中，用于证明覆盖关系。尚未确认的内容不得视为既定契约。

## 1. 设计目标与边界

### 1.1 设计目标

Step 2 负责确定 Core 侧支持单选题垂直试点所需的最小公共模型和运行时能力，包括：

- `PaperInput`、`PageInput`、`QuestionInput` 等输入 DTO。
- Core 内建的统一入站归一化及题型专属归一化。
- Paper、Page、Question 领域对象及其职责边界。
- 单选题答案、完成状态、校验和必要的整卷运行时 API。
- 规则、可见性、必答、进度和运行时题号所需的最小跨题能力。
- 诊断信息和异常输入的降级边界。

完成后的 Core 设计必须能支持 Step 4 UI 单选题以及 Step 5 单选题垂直验证，不提前冻结 UI 和 RichText 的实现细节。

### 1.2 非目标

本阶段不包含：

- UI 组件的 props、events、交互和样式设计。
- RichText 插件 API 或 DOM/HTML 解析行为。
- 除单选题外其余题型的完整领域实现。
- 修改现有业务系统中数组形态的 `paperJson`。
- 增加 `paper.rules` 或启动规则外置迁移。
- 管理端、答题端真实业务代码接入。

## 2. 输入 DTO

### 2.1 PaperInput

`PaperInput` 是宿主传入 Core 的原始输入 DTO，不是 Core 内部的 Paper 领域对象。Core 只定义 DTO，不提供用于包装业务数据的辅助方法。

```ts
interface PaperInput {
  pageList: PageInput[]
}
```

当前只约定 `pageList`。Core 不认识业务字段名 `paperJson`，也不直接接收裸 Page 数组；业务调用方或宿主 Adapter 负责将现有 `paperJson: Page[]` 组织为 `{ pageList: paperJson }`。

Core 是通用引擎，不依赖未约定的业务字段约束自身行为。

### 2.2 QuestionInput

`QuestionInput` 是兼容业务原始输入的宽 DTO。它允许未知字段；未知字段在归一化后保留并透传到 `raw`，但不参与 Core 行为。多个等价字段之间的映射属于入站兼容处理。

单选题输入字段以管理端 `develop` 分支出题组件和真实样本中的字段全集为初始依据：

```ts
interface SingleChoiceQuestionInput {
  id?: string
  type: QuestionTypeInput
  index?: string
  isChildQuestion?: boolean
  parentId?: string
  showColNum?: number
  isMustAnswer?: boolean
  title?: RichTextLike
  listeningScript?: unknown[]
  tips?: RichTextLike
  optionList?: ChoiceOptionInput[]
  isAssist?: boolean
  isShowOtherOption?: boolean
  otherOptionData?: ChoiceOptionInput
  showLetterIndex?: boolean
  isExample?: boolean
  exampleAnswer?: string
  version?: string
  updateVersion?: string
  insertParentType?: string
  cantDrag?: boolean
  code?: string
  blankCodeList?: unknown[]
  [key: string]: unknown
}

interface ChoiceOptionInput {
  id?: string
  text?: string
  html?: string
  imgList?: unknown[]
  resourceList?: unknown[]
  isHtml?: boolean
  rules?: ChoiceOptionRulesInput
  isOther?: boolean
  code?: string
  [key: string]: unknown
}
```

上述字段是兼容输入全集，不等于单选题领域对象字段全集。哪些字段归一化为领域属性、哪些字段仅保留在 `raw`，随对应行为问题逐项确认。

## 3. 题型与标识归一化

### 3.1 题型字段

领域对象不增加 `kind`。Core 内部定义数字枚举，并继续使用 `type` 表达题型：

```ts
enum QuestionType {
  SingleChoice = 1,
}

type QuestionTypeInput = QuestionType | `${QuestionType}` | number | string
```

输入归一化兼容数字 `1` 和数字字符串 `'1'`，领域对象中的 `type` 统一为 `QuestionType.SingleChoice`。其他历史或未知类型的处理遵循入站归一化的局部降级规则。

### 3.2 题目 ID

Core 领域对象只保留一个 `id`，不引入 `runtimeKey` 或第二套身份字段。

- 原始 `id` 存在且在整卷范围唯一时，直接作为领域对象 `id`。
- 原始 `id` 缺失时，根据归一化前的原始结构路径确定性生成 `id`。
- 原始 `id` 重复时，首次出现的题目保留原始 `id`；后续重复项根据各自原始结构路径生成 `id`。
- 路径在洗牌、隐藏过滤、题型过滤等运行时变换之前确定。
- 生成规则、路径格式和保留前缀属于 Core 归一化规范；相同卷子结构在不同用户和环境中必须生成相同 `id`。
- 生成 `id` 只进入规范数据和领域对象，不回写宿主输入，也不覆盖 `raw.id`。
- Core 为缺失、重复或保留前缀冲突记录诊断信息。

路径生成 ID 的稳定性依赖已发布卷子的结构稳定。发布后插入、删除或移动题目应视为卷子新版本，不能要求路径生成 ID 与旧版本保持一致。

## 4. 入站归一化

### 4.1 错误处理原则

入站归一化采用“根结构严格、节点局部降级”的原则：根结构违反 `PaperInput` 契约时拒绝构造 Paper；局部 page、question 或题型数据异常时，尽量隔离到当前节点，避免整卷作答崩溃，并产生可供宿主记录和修复的诊断信息。

- `PaperInput` 不是对象，或 `pageList` 不是数组：抛出输入结构错误。
- page 不是对象：跳过该 page 并记录诊断。
- `page.questionList` 缺失或不是数组：该 page 按空题目列表处理并记录诊断。
- question 不是对象：跳过该题并记录诊断。
- `type` 的数字/数字字符串、等价字段和默认值由归一化处理。
- `id` 缺失或重复时按原始结构路径生成，并记录诊断。
- 未支持的 `type` 保留原始数据，但不创建可作答题目，不参与答案、校验和进度，并记录诊断。
- 单选题 `optionList` 缺失或不是数组时，该题不可作答，不参与进度和合法答案，并记录诊断。
- 未知字段完整保留到 `raw`，不参与 Core 行为。
- 归一化不得修改宿主传入对象。

Core 不兼容 JSON 字符串、接口响应包装或任意业务对象结构。这些情况属于调用方未遵守 `PaperInput` 契约，不属于题目数据兼容。

### 4.2 归一化分层

归一化采用“统一入口 + 各题型独立 Adapter”。题型 Adapter 属于题型模块，但不作为领域对象的方法；输入兼容与领域行为必须分离。

```text
PaperInput
  -> PaperNormalizer
  -> PageNormalizer
  -> QuestionNormalizer（公共字段）
  -> 题型 Normalizer（题型字段）
  -> 规范数据
  -> QuestionFactory
  -> 领域对象
```

各层职责如下：

- `PaperNormalizer` 校验 `pageList` 根结构并编排整卷归一化。
- `PageNormalizer` 处理 page、`questionList` 和原始结构路径。
- `QuestionNormalizer` 处理 `id`、`type`、公共默认值、等价字段、`raw` 和诊断。
- `SingleChoiceNormalizer` 只处理单选题的 `optionList`、其他选项和规则兼容。
- `SingleChoiceQuestion` 只负责答案、完成状态和校验等领域行为，不感知历史字段兼容。

题型模块通过内部定义对象提供归一化和领域对象创建能力：

```ts
interface QuestionDefinition<TInput, TData, TQuestion> {
  type: QuestionType
  normalize(input: TInput, context: NormalizeContext): TData
  create(data: TData): TQuestion
}
```

该定义当前属于 Core 内部装配机制，不作为公共题型扩展 API 冻结。

建议按题型聚合题型专属输入、归一化和模型，同时集中维护公共归一化：

```text
questions/
  single-choice/
    input.ts
    normalize.ts
    model.ts
    definition.ts

normalization/
  paper.ts
  page.ts
  question.ts
  diagnostics.ts
```

## 5. 待确认问题

后续按以下顺序逐项确认：

6. Paper、Page、Question 职责和生命周期。
7. 单选题答案模型。
8. `paper.getAnswers`、`getLegalAnswers`、`setAnswers` 同步 API 语义。
9. `question.getAnswer`、`setAnswer`、`isComplete`、`validate`。
10. 可见性、必答、完成度、进度和运行时题号的最小规则。
11. `optionList[].rules`、`ruleList` 的兼容和执行边界。
12. Core V0 乱序及其对答案和题号的影响。
13. `getStatus`、`setStatus` 的最小续答状态和恢复顺序。
14. Core 错误语义。
15. Step 2 测试设计和追踪矩阵。

## 6. 决策追踪表

| # | 已确认问题 | 覆盖章节 |
|---|---|---|
| 1 | Step 2 设计目标、非目标和验收边界 | §1 |
| 2 | `PaperInput`、`PageInput`、`QuestionInput` 最小公共输入模型 | §2 |
| 3 | 单选题原始 Schema 兼容字段和未知字段透传策略 | §2.2 |
| 4 | ID、题型和标识规范 | §3 |
| 5 | Core 入站归一化流程、异常结构边界和 Adapter 归属 | §4 |
