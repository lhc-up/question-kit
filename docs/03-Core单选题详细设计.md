# 03 Core 单选题详细设计

> 状态：Step 2 设计进行中；问题 1-10 已确认并完成前两批落盘，尚未冻结。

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

`index` 是命题人输入、展示在题目前的自定义序号。它是可选字符串，允许为空或重复，不承担题目身份、排序或系统连续编号职责。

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

## 5. 领域对象与生命周期

### 5.1 职责边界

`Paper` 是作答运行时的聚合根：

- 持有有序 `pageList`、整卷 `questionMap`、归一化诊断和当前 Paper 实例的运行时模块。
- 编排规则、显隐、必答集、进度、系统自动编号、答案批量回填和后续续答恢复。
- 聚合题型答案和校验结果，但不解析或修正题型答案内部结构。

`Page` 持有本页有序题目集合，提供页级遍历、答案和进度聚合。Page 不保存独立答案副本或独立进度状态，所有结果都从当前 Question 状态派生。

`Question` 持有规范数据、只读 `raw` 和自身运行时答案状态，负责本题答案读写、已作答判断、完成判断和题型校验。Question 不知道跨题规则，不决定自己是否属于必答集、进度范围或答案收集范围。

选择类题型可以在 Core 内部共享选项、选中态和禁用选项等能力；展示列数、选项字母等 UI 布局逻辑不进入领域基类。

### 5.2 创建和销毁顺序

```text
PaperInput
  -> 归一化并生成诊断
  -> 题型 Definition 创建 Question
  -> 创建 Page
  -> 创建 Paper 并建立 questionMap
  -> 初始化当前 Paper 的 RuleEngine 等运行时模块
  -> 可选执行答案或状态恢复
  -> 进入作答运行时
```

RuleEngine、Time、Mark、AnswerLog 等运行时模块绑定单个 Paper 实例，由 Paper 统一创建和销毁；不得使用进程级共享实例。重复初始化必须先完整释放旧订阅和状态，领域对象销毁后不得继续响应事件。

QuestionFactory 必须返回已注册题型的有效领域对象。未知题型在归一化阶段已经局部降级，不允许 Factory 以空对象伪装 Question。题目 ID 冲突也不得静默覆盖 `questionMap`。

## 6. 单选题答案

单选题沿用普通题 `answerKey -> value` 契约，普通选择使用稳定作答点 `default`：

```ts
type OptionId = string

type SingleChoiceAnswer = {
  default: [OptionId]
  [blankId: string]: AnswerValue
}
```

普通单选答案示例：

```ts
{ default: ['option-1'] }
```

选择带内部填空的“其他”选项时，填空继续以稳定 `blankId` 作为答案 key：

```ts
{
  default: ['option-other'],
  'blank-1': '补充内容',
}
```

约束如下：

- `default` 必须恰好包含一个当前题有效选项 ID。
- 不使用数组下标、选项文案或运行时题号作为选项身份。
- “其他”选项的内部作答点不增加 `optionAnswer` 包装层。
- 完全未作答使用 `undefined`，不使用 `{ default: [] }` 或空对象表达。
- 外部传入的未知 answer key、未知选项 ID 或非法值不进入运行时状态，并记录诊断，不导致整卷作答崩溃。

## 7. 答案 API

### 7.1 Question API

```ts
interface Question {
  getAnswer(): QuestionAnswer | undefined
  getLegalAnswer(): QuestionAnswer | undefined
  setAnswer(answer?: QuestionAnswer): void
  clearAnswer(): void
}
```

- 所有答案 API 同步执行。
- `getAnswer()` 返回当前过程态答案；`getLegalAnswer()` 仅在答案完全符合题型要求时返回答案，否则返回 `undefined`。
- 返回结果与 Core 内部状态引用隔离。
- `setAnswer(undefined)` 等价于 `clearAnswer()`。
- `setAnswer()` 不保留调用方对象引用，也不修改调用方传入对象。

### 7.2 Paper API

```ts
interface GetAnswersOptions {
  includeHidden?: boolean
}

interface Paper {
  getAnswers(options?: GetAnswersOptions): AnswerMap
  getLegalAnswers(options?: GetAnswersOptions): AnswerMap
  setAnswers(answerMap: AnswerMap): void
}
```

- 三个方法均同步执行。
- `includeHidden` 默认 `false`；设为 `true` 时按当前运行时状态读取隐藏题，已被清空的答案不会恢复。
- Paper 按遍历范围调用对应 Question 方法并过滤 `undefined`，不解析题型答案体。
- 每次读取返回新的 `AnswerMap`，不得暴露内部可变引用。
- `setAnswers()` 只做全量替换：先清空全部题目，再向已知 Question 设置对应答案；输入中未出现的题保持空状态。
- 未知 question ID 和题型内部未知 key 被忽略并记录诊断，不进入运行时。
- 批量设置期间 Question 只更新本题局部状态；全部答案设置完成后，Paper 统一重算规则、应用 `HiddenAnswerPolicy`，再更新其他派生状态，不暴露逐题回填的中间状态。

## 8. 完成状态与校验

### 8.1 Question 状态 API

```ts
interface Question {
  isAnswered(): boolean
  isComplete(): boolean
  validate(): QuestionValidationResult
}
```

单选题语义：

- 未选择有效选项：未作答且未完成。
- 选择普通有效选项：已作答且已完成。
- 选择带内部必填作答点的“其他”选项，但内部作答点尚未完成：已作答但未完成。
- `isComplete()`、`getLegalAnswer() !== undefined` 和 `validate().valid` 对同一状态给出一致结论。

Question 只判断“当前状态能否形成一份完整合法的本题答案”。Question 不根据自身 `required` 或 `visible` 决定是否必须参与交卷；参与范围由 Paper 统一确定。

### 8.2 通用校验骨架

```ts
type ValidationPath = readonly (string | number)[]
type ValidationPaths = readonly [ValidationPath, ...ValidationPath[]]

interface ValidationResult<Issue> {
  valid: boolean
  issues: readonly Issue[]
}

interface QuestionValidationIssueBase<Rule extends string = string> {
  rule: Rule
  questionId: QuestionId
  pageId?: PageId
  paths: ValidationPaths
  message: string
}

type QuestionValidationResult<
  Issue extends QuestionValidationIssueBase = QuestionValidationIssueBase,
> = ValidationResult<Issue>
```

单选题使用以 `rule` 为判别字段的题型联合：

```ts
interface RequiredSelectionIssue
  extends QuestionValidationIssueBase<'required-selection'> {}

interface RequiredBlankIssue
  extends QuestionValidationIssueBase<'required-blank'> {}

interface InvalidBlankIssue
  extends QuestionValidationIssueBase<'invalid-blank'> {}

type SingleChoiceValidationIssue =
  | RequiredSelectionIssue
  | RequiredBlankIssue
  | InvalidBlankIssue

type SingleChoiceValidationResult =
  ValidationResult<SingleChoiceValidationIssue>
```

- `valid === (issues.length === 0)`。
- 校验不通过是正常结构化结果，不抛异常。
- `rule` 用于稳定分类，调用方不得根据 `message` 判断错误类型。
- Core 返回最终可展示的 `message`；Schema 存在对应自定义错误文案时优先使用，否则使用题型默认文案。
- `paths` 相对当前题的 `QuestionAnswer`，至少包含一个路径；一条规则可以关联多个作答点。
- 未选择项使用 `[['default']]`；内部填空使用对应 `blankId` 路径。
- V0 不增加 `params`、`severity`、`scope`、`order` 或 `primaryIssue`。
- `validate()` 同步、无副作用并返回当前题全部 issue；issue 按题型作答点和规则的稳定顺序排列，结果引用隔离。
- Paper 聚合题型 issue 时补齐 `pageId`，保留完整 issues，不选择主错误，也不解析或改写题型内部路径。

## 9. 可见性、必答、进度与题号

### 9.1 可见性

```ts
interface Question {
  readonly visible: boolean
}
```

- Question 不计算自身显隐；Paper/RuleEngine 根据规范规则和当前触发状态更新内部可见性。
- `visible` 对外只读，不公开 `setVisible()` 或属性 setter，避免宿主绕过规则引擎。
- 初始可见性保留在规范数据中，供 Paper/RuleEngine 内部重算，不进入 V0 公共 Question API。
- `true -> false` 时，题目退出有效必答集、进度、交卷校验和系统自动编号，并按 `HiddenAnswerPolicy` 清空或保留答案。
- `false -> true` 时重新进入相应派生集合；`clear` 策略已删除的答案不会自动恢复。
- 可见性未变化时不重复执行清答案等副作用。一次规则级联结束后，Paper 原子更新必答集、进度和系统自动编号，不对外暴露中间状态。

### 9.2 必答配置和有效必答集

规范 Question 数据只保留明确的静态布尔值 `required`：

- `isMustAnswer === true` 归一化为 `required = true`。
- `isMustAnswer === false` 归一化为 `required = false`。
- 字段缺失按历史兼容归一化为 `required = true`，不产生诊断。
- 非布尔值回退为 `required = true` 并产生诊断。
- 原始 `isMustAnswer` 继续保留在 `raw`，`undefined` 不进入领域状态。

`required` 仅表示命题静态配置。Paper 根据可见性和题型是否为可作答单元维护当前有效必答集；隐藏题必须退出必答集且不阻止交卷。可见非必答题完全未作答时不参与交卷校验，开始作答后必须通过题型自身完整性校验。

### 9.3 进度

```ts
interface ProgressSnapshot {
  completed: number
  total: number
  ratio: number
}

interface Page {
  getProgress(): ProgressSnapshot
}

interface Paper {
  getProgress(): ProgressSnapshot
}
```

- 进度统计单元不等同于展示题号；容器题后续可以展开为多个统计单元。
- 当前可见、可作答的必答单元始终计入 `total`。
- 非必答单元完全未作答时不计入；开始作答后计入，清空后退出。因此进度允许从 100% 回退。
- 隐藏题、例题、说明节点和不可作答节点不计入。
- `completed` 是统计范围中 `isComplete()` 为 `true` 的单元数，`ratio = completed / total`。
- `total === 0` 时 `ratio = 0`；始终满足 `0 <= completed <= total` 和 `0 <= ratio <= 1`。
- Page 统计本页，Paper 使用相同口径汇总全部 Page。结果从当前 Question 状态派生，不维护第二份可变进度状态，返回值引用隔离。

### 9.4 自定义序号和系统自动编号

```ts
interface Question {
  /** 命题人输入的题前展示序号 */
  readonly index?: string

  /** Core 按当前运行时结构生成的系统连续编号 */
  readonly autoIndex?: string
}
```

`index` 与 `autoIndex` 是两种不同的展示能力：

- `index` 来自命题数据，是可选字符串，允许为空、重复或使用非数字形式；不承担身份、排序或自动连续编号职责。
- Core 始终计算 `autoIndex`，不读取宿主 `paperEntity.panelNum` 等外围业务配置。
- `autoIndex` 按当前运行时 Page/Question 顺序从 `'1'` 开始跨页连续生成；当前隐藏、例题、说明和不可编号节点为 `undefined`。
- 显隐、乱序或运行时结构变化后，Paper 原子重算 `autoIndex`；它是当前展示状态，不是稳定身份。
- `index` 和 `autoIndex` 都是展示值。答案、规则、统计、持久化和题目定位只能使用 `id`。
- UI/宿主根据业务配置明确选择展示 `index` 或 `autoIndex`，不得通过 `autoIndex || index` 隐式混合两种模式。
- 自动编号不写回规范数据、`raw` 或宿主输入。组合题、试题组等容器的编号规则在对应题型批次确认。

## 10. 待确认问题

后续按以下顺序逐项确认：

11. `optionList[].rules`、`ruleList` 的兼容和执行边界。
12. Core V0 乱序及其对答案和题号的影响。
13. `getStatus`、`setStatus` 的最小续答状态和恢复顺序。
14. Core 错误语义。
15. Step 2 测试设计和追踪矩阵。

## 11. 决策追踪表

| # | 已确认问题 | 覆盖章节 |
|---|---|---|
| 1 | Step 2 设计目标、非目标和验收边界 | §1 |
| 2 | `PaperInput`、`PageInput`、`QuestionInput` 最小公共输入模型 | §2 |
| 3 | 单选题原始 Schema 兼容字段和未知字段透传策略 | §2.2 |
| 4 | ID、题型和标识规范 | §3 |
| 5 | Core 入站归一化流程、异常结构边界和 Adapter 归属 | §4 |
| 6 | Paper、Page、Question 职责和生命周期 | §5 |
| 7 | 单选题答案模型 | §6 |
| 8 | Paper 与 Question 同步答案 API | §7 |
| 9 | Question 完成状态和结构化校验契约 | §8 |
| 10 | 可见性、必答、进度、自定义序号和系统自动编号 | §9 |
