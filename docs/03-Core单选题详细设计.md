# 03 Core 单选题详细设计

> 状态：Step 2 的 15 个设计问题已全部确认并落盘，等待完整性复检和冻结确认。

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
- 正确答案、评分、判卷或成绩模型；本阶段只校验用户答案能否形成题型允许的合法答案。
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

interface PageInput {
  pageId?: string
  questionList?: QuestionInput[]
  [key: string]: unknown
}

interface QuestionInput {
  id?: string
  type?: QuestionTypeInput
  questionList?: QuestionInput[]
  [key: string]: unknown
}
```

当前只约定 `pageList`。Core 不认识业务字段名 `paperJson`，也不直接接收裸 Page 数组；业务调用方或宿主 Adapter 负责将现有 `paperJson: Page[]` 组织为 `{ pageList: paperJson }`。

Core 是通用引擎，不依赖未约定的业务字段约束自身行为。

### 2.2 QuestionInput

`QuestionInput` 是兼容业务原始输入的宽 DTO。它允许未知字段；未知字段在归一化后保留并透传到 `raw`，但不参与 Core 行为。多个等价字段之间的映射属于入站兼容处理。

单选题输入字段以管理端 `develop` 分支出题组件和真实样本中的字段全集为初始依据：

```ts
interface SingleChoiceQuestionInput extends QuestionInput {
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
- `getAnswer()` 返回当前过程态答案；`getLegalAnswer()` 返回其中当前可保留的合法答案投影，没有任何合法作答点时返回 `undefined`。
- 单个作答点自身非法时只排除该点；依赖多个作答点的规则失败时排除该规则涉及的全部作答点，不影响未参与该规则的独立合法作答点。
- 合法答案可以是不完整答案。例如选中“其他”选项但其内部必填空尚未完成时，合法投影可以保留已选择的有效选项并排除非法或未完成的内部作答点。
- 返回结果与 Core 内部状态引用隔离。
- `setAnswer(undefined)` 等价于 `clearAnswer()`。
- `setAnswer()` 不保留调用方对象引用，也不修改调用方传入对象。

### 7.2 Paper API

```ts
interface GetAnswersOptions {
  includeHidden?: boolean
}

interface SetAnswersResult {
  diagnostics: readonly CoreDiagnostic[]
}

interface Paper {
  getAnswers(options?: GetAnswersOptions): AnswerMap
  getLegalAnswers(options?: GetAnswersOptions): AnswerMap
  setAnswers(answerMap: AnswerMap): SetAnswersResult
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
- `isComplete()` 判断题型要求的作答点是否答完；`validate()` 返回当前过程态的全部校验问题；`getLegalAnswer()` 提取当前可独立保留的合法作答。三者没有等价关系。
- 部分作答合法但尚未答完时，`getLegalAnswer()` 可以返回部分答案，同时 `isComplete()` 为 `false`。
- 全部作答点均已填写但存在格式或跨作答点规则错误时，完整性、校验结果和合法投影仍须分别计算，不能互相推断。

| 当前状态 | `isAnswered()` | `isComplete()` | `validate().valid` | `getLegalAnswer()` |
|---|---:|---:|---:|---|
| 未选择选项 | false | false | false | `undefined` |
| 选择普通有效选项 | true | true | true | 完整答案 |
| 选择“其他”，内部必填空未填写 | true | false | false | 保留有效选项、排除未完成作答点的部分答案 |
| 选择“其他”，内部必填空已填写但格式非法 | true | true | false | 保留有效选项、排除非法作答点的部分答案 |
| 选择“其他”，内部必填空合法 | true | true | true | 完整答案 |

Question 分别判断当前过程态的作答情况、完整性和合法性。Question 不根据自身 `required` 或 `visible` 决定是否必须参与交卷；参与范围由 Paper 统一确定。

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

## 10. 规则归一化与执行

### 10.1 Adapter 与 RuleEngine 的边界

历史规则仍从现有题型字段进入，包括 `optionList[].rules`、`ruleList` 及其等价字段。题型 Normalizer 负责识别这些历史物理结构并归一为 Core 内部的规范规则定义，但不创建运行时规则图，也不执行规则。

RuleEngine 接收规范题目和规范规则定义，在当前 Paper 实例内完成引用解析、规则索引、依赖图构建和执行。V0 不单独公开 `RuleCompiler`；编译是 RuleEngine 的内部阶段，避免调用方理解或维护两套生命周期。

```text
历史题型字段
  -> 题型 Normalizer：兼容并生成规范规则定义
  -> RuleEngine：解析引用并建立当前 Paper 的运行时规则图
  -> 答案变化：计算受影响闭包并原子提交结果
```

- Adapter 不承担运行时图构建、级联顺序、答案清理或状态提交。
- Question 不解析跨题规则，也不通过全局事件询问自己是否可见。
- RuleEngine 只绑定当前 Paper；不同 Paper 的规则索引、订阅和执行状态完全隔离。
- 规则引用未知题目或选项时跳过对应边并产生归一化诊断，不使整卷无法作答。
- 循环或无法收敛的规则不得导致无限执行；RuleEngine 保持最近一次完整稳定状态并产生诊断。

### 10.2 V0 规则语义

单选题阶段保留旧业务中能够由现有 Schema 表达的规则语义，但不保留旧事件总线的执行机制：

- 选项选中后显示目标题目。
- 选项选中后隐藏目标题目。
- 跳转或目标区间规则优先于普通显隐规则。
- 选项关联规则可以禁用目标选项；已选选项变为禁用时，题型答案按当前规范重新校验和清理。

同一目标同时收到多条规则时，执行优先级固定为：目标或跳转规则、已触发的显示规则、已触发的隐藏规则、题目初始可见状态。一次答案命令引发的规则级联完成后，Paper 才统一提交可见性、禁用状态、`HiddenAnswerPolicy` 副作用、进度和自动题号，对外不暴露中间状态。

规则兼容必须通过特征测试证明语义，而不是对旧组件事件调用顺序逐行复刻。未来规则外置或新增 Paper 级持久化结构属于独立版本化变更。

## 11. 运行时结构操作与乱序

### 11.1 API 边界

乱序是调用方主动调用的 Paper 能力，不通过 `PaperRuntimeOptions` 在初始化时隐式执行。V0 提供以下明确操作：

```ts
type RandomSource = () => number

interface ShuffleOptions {
  /** 每次返回 [0, 1)；省略时使用 Core 默认随机源 */
  random?: RandomSource
}

interface ShuffleOptionsOptions extends ShuffleOptions {
  excludeQuestionIds?: readonly QuestionId[]
}

interface Paper {
  shufflePages(options?: ShuffleOptions): void
  shuffleQuestions(options?: ShuffleOptions): void
  shuffleOptions(options?: ShuffleOptionsOptions): void
  moveExamplesToFront(): void
  removeQuestionsByType(questionTypes: readonly QuestionType[]): void
  removeParagraphs(): void
}
```

`removeParagraphs()` 是 `removeQuestionsByType()` 的语法糖。Core 不因题目乱序自动删除段落说明，也不根据题型擅自把说明、例题或其他节点作为不可越过的业务锚点。

选项乱序使用排除集合：默认处理所有当前支持选项乱序的题目，仅将少量例外题目 ID 放入 `excludeQuestionIds`。例如业务希望例题移动到页首且例题选项保持不变时，可以先取得例题 ID，调用 `moveExamplesToFront()`，再将这些 ID 传给 `shuffleOptions()`。

V0 不提供逐节点 `true/false` 谓词来决定位置，也不实现任意分块排序。未来确有需求时，新增按 page、question、option 层级由调用方接管排序结果的专门 API，不把该能力伪装成乱序过滤器。

### 11.2 确定性和状态保持

- `shufflePages()` 只重排 Paper 的页面；`shuffleQuestions()` 分别重排每页直接题目；`shuffleOptions()` 分别重排适用题目的直接选项。
- 乱序算法接受 Core 规定的随机源参数；测试和需要可复现结果的宿主可以传入确定性随机源。随机源返回非有限数或 `[0, 1)` 之外的值属于调用误用，命令抛异常且保持原子性。
- 结构操作只改变运行时顺序或显式删除节点，不改变节点 `id`，答案始终随节点身份保留。
- 所有结构操作在副本上完成并原子提交，不修改宿主输入、规范数据 `raw` 或调用方参数。
- 操作完成后统一重建必要索引、规则引用、进度和 `autoIndex`。
- 例题前置保持例题之间及普通题之间的相对顺序。
- 页面、题目或选项数量为 0 或 1 时操作幂等。

## 12. Paper 快照与内部时钟

### 12.1 快照模型

续答能力命名为 Snapshot，不再使用宽泛的 Status。快照保存当前 Paper 运行时树的一个完整、引用隔离的数据对象；页面、题目、子题和选项顺序按树形层级表达，不拆成页面顺序、题目顺序、选项顺序等多个平行 Map。

快照当前只约定运行时恢复需要的数据和 `timestamp`，不增加 `version` 或卷子唯一指纹。快照不会长期跨版本保存；后续确有迁移需求时再增加版本协议。

```ts
interface PaperSnapshot {
  timestamp: number
  pageList: readonly PageSnapshot[]
}

interface PageSnapshot {
  pageId: PageId
  questionList: readonly QuestionSnapshot[]
}

interface QuestionSnapshot {
  id: QuestionId
  answer?: QuestionAnswer
  optionIdList?: readonly OptionId[]
  questionList?: readonly QuestionSnapshot[]
}
```

V0 的树节点只保存恢复所需的身份、有序子节点、当前答案和适用题型的选项顺序。后续题型需要新增自身可恢复状态时，在对应 `QuestionSnapshot` 联合成员中增加类型化字段，不增加无约束状态容器。`visible`、`complete`、进度、`autoIndex`、规则执行结果、diagnostics 和 `raw` 都是派生值或输入事实，不写入快照。

快照必须满足：

- 结构、答案和其他可恢复运行时状态位于同一棵树中。
- 快照不保存业务操作意图，例如“应删除段落说明”；业务必须在创建或恢复前主动调用相应结构 API。
- 快照读取结果与 Paper 内部状态引用隔离，修改快照不得影响 Paper。
- 创建快照、恢复快照和答案设置都不得修改调用方对象。

### 12.2 恢复门槛和顺序

结构恢复采用严格门槛：当前 Paper 与快照的全部 page ID 及各页全部 question ID 能够一一对应时，才恢复页面和题目结构顺序。不通过门槛时保持当前结构不变；不使用选项一致性来判断是否为同一道题。

除结构外的状态采用按 ID 尽力恢复：

- 题目答案能够匹配当前题目时恢复，不能匹配时忽略并记录诊断。
- 选项顺序等题内状态按当前仍存在的选项 ID 尽力应用；新增、删除或未知选项不阻断其他状态恢复。
- 一项状态不匹配只影响自身，不回滚已经成功匹配的其他非结构状态。

恢复顺序固定为：校验结构门槛、可选恢复结构顺序、按 ID 恢复题型状态和答案、统一重算规则、可见性、进度及自动题号。恢复过程不对外暴露中间状态。

```ts
interface RestoreSnapshotResult {
  structureRestored: boolean
  diagnostics: readonly CoreDiagnostic[]
}
```

### 12.3 Clock

每个 Paper 只维护一个内部 Clock。宿主可以在创建 Paper 时传入服务器等可信来源的绝对时间基准，Paper 在此基准上持续维护当前绝对时间；未传入时使用运行环境的绝对时间。

- 快照 `timestamp` 从该 Clock 读取，便于宿主比较本地和服务端快照的新旧。
- Clock 是 Paper 内部实现，不作为 `paper.clock` 公开，也不再维护第二个“答题 Clock”。
- 恢复旧快照不得让当前 Clock 或后续快照时间回退。
- 临时计算两个操作的时间间隔可以在实现内部使用单调时间源，但不为此增加第二套领域时钟或公共 API。
- 倒计时、最短作答时长、每页停留时长等业务计时策略不进入本阶段 Paper API。

## 13. 校验、诊断与异常

### 13.1 三类失败语义

Core 明确区分三类结果：

1. `QuestionValidationIssue`：用户答案不满足题型要求，是正常领域结果，不抛异常。
2. `CoreDiagnostic`：输入兼容、未知引用、降级、答案或快照部分无法应用等可恢复问题。
3. 异常：根输入违反调用契约、调用方明显误用 API，或 Core 内部不变量被破坏。

ValidationIssue 与 Diagnostic 不互相转换。Paper 聚合校验时保留题型 issue；宿主记录诊断时不能把它当成用户应修改的答案错误。

### 13.2 Diagnostic 契约

```ts
type DiagnosticPath = readonly (string | number)[]
type DiagnosticPaths = readonly [DiagnosticPath, ...DiagnosticPath[]]

interface CoreDiagnosticBase<Code extends string = string> {
  code: Code
  message: string
  paths: DiagnosticPaths
  pageId?: PageId
  questionId?: QuestionId
}
```

- `code` 是稳定判别字段，宿主不得根据 `message` 分类。
- `paths` 至少包含一个路径；一项问题涉及多个输入位置时使用多个路径。
- 具体 diagnostic 使用以 `code` 为判别字段的联合，并只在对应成员上增加有明确语义的类型化字段。
- V0 不增加统一的 `severity`、`source`、时间、`raw` 或无约束 `details`。
- 归一化诊断只通过 `paper.normalizationDiagnostics` 暴露。
- `setAnswers()` 返回当前调用产生的只读 diagnostics。
- `restoreSnapshot()` 返回 `structureRestored` 和当前调用产生的只读 diagnostics。
- Paper 不维护累计诊断池，也不发送全局诊断事件。

### 13.3 异常与原子性

V0 不提前建立自定义 Error 继承体系或错误码。根输入不合法、调用参数违反公开契约或内部不变量失败时直接抛出常规异常，并保证操作原子性：创建失败不返回半成品 Paper，运行时命令失败保留命令前完整状态。

题目局部脏数据、未知题型、未知规则引用、未知答案 key 和快照局部不匹配属于诊断，不得升级成使整个作答运行时崩溃的异常。

## 14. 测试与追踪治理

Step 2 的完整测试设计见 `03-Core单选题测试设计.md`，架构、设计、需求和测试的双向覆盖见 `03-Core单选题追踪矩阵.md`。

测试按纯函数单元、Question 领域行为、Paper/RuleEngine 集成、公共契约与不变量、真实样本回放、发布包消费六层组织。测试数量不作为完成标准；全部适用需求、边界、异常、顺序和不变量必须有可执行断言，并对核心纯逻辑执行变异测试。

初始版本发布后继续维护同一回归用例库。持续使用、宿主接入、真实数据回放或测试中发现的失败场景必须先归因；属于 Core 缺陷或新确认 Core 契约的，增加最小可复现用例、稳定测试编号、来源和修复版本，并进入后续所有版本的全量门禁。宿主业务、UI、网络或设备问题留在对应测试域，不得为扩大 Core 用例数量而错误下沉。

## 15. 决策追踪表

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
| 11 | 历史规则兼容、规范规则定义和 RuleEngine 执行边界 | §10 |
| 12 | 主动结构操作、乱序、例题前置和显式删除 API | §11 |
| 13 | 整树快照、按 ID 恢复门槛和单一内部 Clock | §12 |
| 14 | ValidationIssue、CoreDiagnostic 和异常边界 | §13 |
| 15 | Step 2 测试设计、追踪矩阵和持续回归机制 | §14；配套测试文档 |
