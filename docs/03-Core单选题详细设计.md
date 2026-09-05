# 03 Core 单选题详细设计

> 状态：已冻结。项目负责人于 2026-09-05 确认；后续任何业务语义或公共契约变更必须先说明原因、影响和迁移方案并重新确认。

本文档是 Step 2 Core（单选题）阶段已冻结的正式详细设计。正文按设计对象组织；已确认问题保留在末尾“决策追踪表”中，用于证明覆盖关系。实现与 OpenSpec 必须忠实承接本文，不得自行改变已确认业务规则。

## 1. 设计目标与边界

### 1.1 设计目标

Step 2 负责确定 Core 侧支持单选题垂直试点所需的最小公共模型和运行时能力，包括：

- `PaperInput`、`PageInput`、`QuestionInput` 等输入 DTO。
- Core 内建的统一入站归一化及题型专属归一化。
- Paper、Page、Question 领域对象及其职责边界。
- 单选题答案、完成状态、校验和必要的整卷运行时 API。
- 规则、可见性、必答、进度和运行时题号所需的最小跨题能力。
- 完整的跨题规则引擎能力，以及可在运行时创建前独立使用的 Schema 题树纯工具。
- 独立、平台无关的富文本语义解析能力，供题型归一化和外部工具共同复用。
- 诊断信息和异常输入的降级边界。

完成后的 Core 设计必须能支持 Step 4 UI 单选题以及 Step 5 单选题垂直验证，不提前冻结 UI 和 RichText 的实现细节。

### 1.2 非目标

本阶段不包含：

- UI 组件的 props、events、交互和样式设计。
- RichText 插件 API、富文本渲染、编辑、样式、HTML 安全清洗或浏览器 DOM 行为；Core 自身的 HTML 语义解析属于本阶段范围。
- 除单选题外其余题型的完整领域实现。
- 为尚未实现的题型创建 Stub、空领域对象或提前冻结题型答案契约；完整规则引擎只预留这些题型接入所需的事实与结果边界。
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

interface RichTextLike {
  text?: string
  html?: string
  resourceList?: unknown[]
  imgList?: unknown[]
  isHtml?: boolean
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
  MultipleChoice = 2,
  Table = 3,
  Completion = 4,
  ShortAnswer = 5,
  Ranking = 6,
  Inventory = 7,
  Paragraph = 8,
  Combination = 9,
  QuestionGroup = 10,
  Record = 11,
  Painting = 13,
  Writing = 14,
  Composition = 15,
  Judge = 17,
  Match = 18,
  Interactive = 19,
}

type QuestionTypeInput = QuestionType | `${QuestionType}` | number | string
```

输入归一化兼容数字和等价数字字符串。17 种独立题型编号是长期公共枚举；Step 2 只注册并创建 `SingleChoiceQuestion`。枚举中已知但尚未实现的题型，以及枚举外未知类型，均不以 Stub 进入作答运行时；未知类型按原始题树递归过滤并记录诊断，页面即使因此为空也保留，是否删除空页面由调用方显式执行 `paper.removeEmptyPages()`。

### 3.2 Page、Question、Option、Blank ID

```ts
type PageId = string
type QuestionId = string
type OptionId = string
type BlankId = string
```

Page、Question、Option、Blank 各自只保留一个稳定 ID，不引入 `runtimeKey` 或第二套身份字段。四类 ID 各自在整份 Paper 范围内唯一；不同类型属于不同命名空间，因此 page、question、option、blank 之间允许出现相同字符串。

- 原始 ID 存在且在所属类型的整卷命名空间内唯一时，直接作为规范对象 ID；合法 UUID 不重新生成。
- 原始 ID 缺失时，根据归一化前的原始结构路径确定性生成 ID。
- 原始 ID 重复时，首次出现的节点保留原始 ID；后续重复节点根据各自原始结构路径生成 ID。
- 路径在洗牌、隐藏过滤、题型过滤等运行时变换之前确定。
- 生成规则、路径格式和保留前缀属于 Core 归一化规范；相同卷子结构在不同用户和环境中必须生成相同 `id`。
- 生成 ID 只进入规范数据和领域对象，不回写宿主输入，也不覆盖 `raw` 中的原始 ID 字段。
- Core 为缺失、重复或保留前缀冲突记录诊断信息。

路径生成 ID 的稳定性依赖已发布卷子的结构稳定。发布后插入、删除或移动节点应视为卷子新版本，不能要求路径生成 ID 与旧版本保持一致。

## 4. 入站归一化

### 4.1 错误处理原则

入站归一化采用“根结构严格、节点局部降级”的原则：根结构违反 `PaperInput` 契约时拒绝构造 Paper；局部 page、question 或题型数据异常时，尽量隔离到当前节点，避免整卷作答崩溃，并产生可供宿主记录和修复的诊断信息。

- `PaperInput` 不是对象，或 `pageList` 不是数组：抛出输入结构错误。
- page 不是对象：跳过该 page 并记录诊断。
- `page.questionList` 缺失或不是数组：该 page 按空题目列表处理并记录诊断。
- question 不是对象：跳过该题并记录诊断。
- `type` 的数字/数字字符串、等价字段和默认值由归一化处理。
- page、question、option 或 blank ID 缺失或重复时按各自原始结构路径生成，并记录诊断。
- 枚举内尚未实现的题型不创建运行时对象；枚举外未知 `type` 连同其未知子树按递归遍历规则过滤并记录诊断。过滤不会隐式删除空页面。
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

Schema Adapter 还负责历史规则字段的单向清洗：`show` 与拼写错误的 `visiable` 统一归入规范字段 `visible`。同一目标同时存在时以 `visiable` 为准，`show` 只为尚未覆盖的目标补充 `visible: true`。输入对象和 `raw` 保留原值；规范 Schema、RuleEngine 和任何新输出均不认识、读取或产生 `show`、`visiable`。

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

### 4.3 富文本语义解析

Compatibility Adapter 只处理历史字段名、拼写、默认值和物理结构兼容，不负责从 HTML 中解释作答语义。Core 为此提供独立、无状态、平台无关的包级纯工具：

```ts
type BlankKind =
  | 'text'
  | 'number'
  | 'integer'
  | 'decimal'
  | 'select'
  | 'match'

interface BlankDefinitionBase<Kind extends BlankKind> {
  readonly id: BlankId
  readonly kind: Kind
  readonly allowEmpty: boolean
}

interface TextBlankDefinition extends BlankDefinitionBase<'text'> {
  readonly maxLength?: number
}

interface NumberBlankDefinition extends BlankDefinitionBase<'number'> {
  readonly min?: number
  readonly max?: number
  readonly maxDecimalPlaces?: number
}

interface IntegerBlankDefinition extends BlankDefinitionBase<'integer'> {
  readonly min?: number
  readonly max?: number
}

interface DecimalBlankDefinition extends BlankDefinitionBase<'decimal'> {
  readonly min?: number
  readonly max?: number
  readonly minDecimalPlaces?: number
  readonly maxDecimalPlaces?: number
}

interface SelectBlankDefinition extends BlankDefinitionBase<'select'> {
  readonly options: readonly string[]
}

interface MatchBlankDefinition extends BlankDefinitionBase<'match'> {}

type BlankDefinition =
  | TextBlankDefinition
  | NumberBlankDefinition
  | IntegerBlankDefinition
  | DecimalBlankDefinition
  | SelectBlankDefinition
  | MatchBlankDefinition

type BlankArithmeticOperator = 'add' | 'subtract' | 'multiply' | 'divide'
type BlankComparisonOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'

type BlankArithmeticExpression =
  | { readonly kind: 'literal'; readonly value: number }
  | { readonly kind: 'blank'; readonly blankId: BlankId }
  | {
      readonly kind: 'unary'
      readonly operator: 'plus' | 'minus'
      readonly operand: BlankArithmeticExpression
    }
  | {
      readonly kind: 'arithmetic'
      readonly operator: BlankArithmeticOperator
      readonly left: BlankArithmeticExpression
      readonly right: BlankArithmeticExpression
    }

interface BlankComparisonExpression {
  readonly kind: 'comparison'
  readonly operator: BlankComparisonOperator
  readonly left: BlankArithmeticExpression
  readonly right: BlankArithmeticExpression
}

interface BlankRelationRule {
  readonly id: string
  readonly expression: BlankComparisonExpression
  readonly blankIds: readonly BlankId[]
  readonly message: string
}

interface StemModel {
  readonly blanks: readonly BlankDefinition[]
  readonly relations: readonly BlankRelationRule[]
}

interface BlankRelationInput {
  readonly expression: string
  readonly message: string
}

type BlankRuleCompileIssueCode =
  | 'empty-expression'
  | 'empty-message'
  | 'invalid-syntax'
  | 'expression-limit-exceeded'
  | 'invalid-comparison'
  | 'unknown-blank-reference'
  | 'unsupported-blank-kind'
  | 'unsupported-expression'
  | 'constant-division-by-zero'

interface BlankRuleCompileIssue {
  readonly code: BlankRuleCompileIssueCode
  readonly relationIndex: number
  readonly path: readonly (string | number)[]
  readonly message: string
}

interface CompileBlankRelationsResult {
  readonly ok: boolean
  readonly rules: readonly BlankRelationRule[]
  readonly issues: readonly BlankRuleCompileIssue[]
}

interface BlankRelationFailure {
  readonly ruleId: string
  readonly blankIds: readonly BlankId[]
  readonly message: string
}

interface EvaluateBlankRelationsResult {
  readonly valid: boolean
  readonly failures: readonly BlankRelationFailure[]
}

interface CompileBlankRelationsContext {
  readonly questionId: QuestionId
  readonly sourcePath: readonly (string | number)[]
}

interface ParseStemModelResult {
  readonly model: StemModel
  readonly diagnostics: readonly CoreDiagnostic[]
}

function parseStemModel(
  richText: RichTextLike,
): ParseStemModelResult

function compileBlankRelations(
  inputs: readonly BlankRelationInput[],
  blanks: readonly BlankDefinition[],
  context: CompileBlankRelationsContext,
): CompileBlankRelationsResult

function evaluateBlankRelations(
  rules: readonly BlankRelationRule[],
  values: ReadonlyMap<BlankId, number>,
): EvaluateBlankRelationsResult
```

`parseStemModel()` 固定使用私有内联的 `parse5@8.0.1` `parseFragment()` 将 HTML 字符串解析为第三方 AST，再由 Core 自有 visitor 提取约定语义节点、稳定 `blankId` 和 BlankDefinition。它不得依赖 `window`、`document`、`DOMParser`、`querySelector`、Vue、RichText 包、Node 内置模块或 Paper/Page/Question 实例；相同输入必须得到确定、引用隔离的结果，且不得修改输入。无语义填空的富文本正常返回空 `blanks`，不要求调用方预先传入 `{ blanks: [] }`。

parse5 进入显式 bundle allowlist 并固定版本、私有内联；其 AST 和类型不进入公共声明、Schema、快照或运行时状态。宿主不安装、不注入也不配置 HTML parser。解析前使用 Core 固定上限检查 HTML 长度；visitor 使用迭代或有界递归并限制节点总数和最大深度，超限时产生诊断并停止当前富文本解析，不影响其他题目。

Core 只识别具有 `inputFrameBoxElement` class 的语义节点，属性名按 HTML 规则不区分大小写，并正确解码 `&quot;` 等实体。`inputid` 和 `data` 进入白名单提取；`data` JSON 在长度受限后解析，并只读取已确认的填空键。`script/style` 内容、事件属性、URL、原型键及其他标签属性不执行、不求值，也不进入 BlankDefinition。该 parser 不是 sanitizer；原始 HTML 的安全渲染仍由 RichText/UI 边界负责。

解析器只负责 HTML 中的 Core 领域语义，不负责渲染、样式、编辑器文档、HTML 安全清洗或资源加载。无法识别或损坏的语义节点按可恢复问题返回 diagnostics，不通过日志、全局事件或浏览器异常通道上报。

HTML parser 只提取填空节点、`inputid` 和原始 `data` 属性；Blank Compatibility Adapter 再将历史字段单向清洗为 `BlankDefinition`：

- 历史 `type` 数字 `1-6` 依次映射为 `text/number/integer/decimal/select/match`；缺失按 `text`，未知值诊断后降级为 `text`。
- 规范 `allowEmpty` 存在时优先；否则将历史 `isNull` 映射为 `allowEmpty`；均缺失时为 `false`。新规范数据和新题不再产生 `isNull`。
- `maxCharacter -> maxLength`；存在规则对象但缺失该字段的文本空沿用默认 `10`，完全没有 `data` 的历史空不增加最大长度。
- `minValue/maxValue` 解析为有限数值 `min/max`；空字符串、`null` 或缺失表示未设置。
- `maxDecimalForNumber: false` 表示未设置，否则映射为 `maxDecimalPlaces`。
- 小数优先使用 `minDecimalForFloat/maxDecimalForFloat`；历史 `decimalNum` 只补充缺失项，并映射为相同的最小、最大小数位。新数据不再产生 `decimalNum`。
- 下拉运行时只保留 `selectList -> options`；`selectValueStr` 是编辑态冗余字段。`width/style` 是呈现字段，三者均不进入 StemModel。
- 文本实际校验 `maxLength`，数字/整数/小数校验格式、范围和小数位，下拉值必须属于 `options`；匹配空的选项关系由后续 Match QuestionDefinition 接入，原子层仍校验空值语义。

`QuestionDefinition.normalize()` 知道本题型哪些富文本位置承载作答语义，并调用同一个解析器生成规范题型数据；Paper 只负责遍历题树和编排 Definition，不识别题型富文本字段。`SingleChoiceDefinition` 当前至少处理启用的“其他”选项作答语义。Question 运行时只消费已生成的 StemModel，不在每次作答、校验或读取答案时重复解析 HTML。

`parseStemModel(richText)` 只解析该富文本自身的 blanks，初始 `relations` 为空。拥有题型上下文的 QuestionDefinition 再把 Compatibility Adapter 产生的关系输入交给 `compileBlankRelations()`，将成功编译的 rules 与 blanks 组合成最终 StemModel；HTML parser 不读取题目级 `strideList`。

题型 Compatibility Adapter 将 `isStrided/strideList` 转成 `BlankRelationInput[]`：`isStrided !== true` 时为空；`value -> expression`、`errorMessage -> message`，`select` 只是旧编辑器最后选择的临时值，丢弃且不进入规范模型。编译前单向规范化历史运算符：`× -> *`、`÷ -> /`、`≥ -> >=`、`≤ -> <=`、单个 `= -> ==`，并兼容已有全角数字和符号。历史 `【N】` 在编译期按 StemModel 中的填空顺序解析一次并替换为稳定 blankId；运行时不再依赖 DOM 或数组序号。

跨空规则完整实现在本阶段落地为两个无状态纯工具：`compileBlankRelations()` 编译规则，`evaluateBlankRelations()` 对已编译规则求值。后续填空题只增加自身 QuestionDefinition 接入和题型集成测试，不重写编译或求值逻辑。

表达式解析固定使用 `jsep@1.4.0`。jsep 只生成内部临时 AST；Core 编译器只接受有限数字、已绑定 blankId、正负号、`+ - * /`、`> < = != >= <=` 和括号，并转换为上面的 Core 自有 AST。jsep AST 不进入公共返回值、Schema、快照或运行时状态。函数、属性访问、数组、对象、赋值、逻辑运算、字符串、任意标识符、多级比较和非有限数一律产生编译 issue。每条表达式必须恰好以一个比较运算符为根，且只能引用 number/integer/decimal 空。

jsep 官方配置允许模块级增删运算符、字面量和插件，因此本项目将它与 parse5 一并登记为构建 bundle allowlist 的私有内联依赖，而不是 external runtime dependency；发布包不暴露两者的入口、实例或类型，宿主安装或修改自己的同名依赖不得影响 Core。依赖固定版本并进入 lockfile、许可证、漏洞、bundle 模块图和 tarball 审计。即使私有 parser 接受了更宽语法，Core AST 白名单仍是最终执行边界。

私有内联不豁免既有 ES2015 发布契约。parse5 官方构建目标高于 ES2015，而当前 `@rollup/plugin-typescript` 只转译项目 TypeScript；Step 2 必须在 Rollup 完整输出阶段增加 JavaScript 语法转换，对 Core 与 bundle allowlist 依赖统一降级到不高于 ES2015。实现采用官方 `@rollup/plugin-babel` output plugin 或经门禁证明等价的 Rollup 输出转换器，精确开发依赖版本写入 lockfile；不得注入 core-js、全局 polyfill或改变 ESM-only 产物。构建检查必须扫描最终 tarball JavaScript 语法、sourcemap 和依赖图，而不是根据上游 package 的 tsconfig 推断兼容性。

编译器在调用第三方 parser 前检查固定最大字符串长度，解析后检查固定最大 AST 深度、节点数和 blank 引用数；不得开放调用方配置这些安全上限。常量除零在编译期拒绝，动态除零、缺值、NaN、Infinity 或非布尔最终结果在求值期确定为该关系失败。编译和求值均有界、无循环、无动态函数调用，不使用 `eval()`、`new Function()` 或完整 mathjs 表达式执行器。

出题 UI、批量出题工具和其他写入入口在保存前调用同一个 `compileBlankRelations()`；`ok: false` 时必须显示 issues 并阻止保存。运行时 `createPaper()` 仍对历史数据二次编译：单条非法关系不进入 StemModel，编译 issue 转为 normalization diagnostic，其他合法关系和整份 Paper 继续工作。出题硬阻断与运行时降级共用同一语法和语义真相，不能各自实现验证器。

`CompileBlankRelationsResult` 始终同时返回合法规则子集和全部编译 issues，并满足 `ok === (issues.length === 0)`。出题端只接受 `ok: true`；运行时采用 `rules` 合法子集并将 issues 转为诊断。调用方必须显式传入所属 `questionId` 和归一化前 `strideList` 根路径；规则 ID 根据该 context 与关系项索引确定性生成，不使用表达式文本哈希、随机数或全局状态。issues 与 rules 均按输入规则顺序稳定排列。

运行时先完成全部原子填空校验；任一原子空非法时不执行跨空规则。可见非必答题完全未作答，或所有空均 `allowEmpty` 且整题完全未作答时，不执行跨空规则。其他参与作答状态下，每条关系都必须求值为 `true`；被引用空缺少可求值的合法数值时该关系失败。`validate()` 返回全部失败关系，UI 可以只展示第一条；每条 issue 的 paths 包含该关系引用的全部 blankId。`getLegalAnswer()` 排除所有失败关系涉及的空，保留未参与失败关系的独立合法答案。

包外 Node、小程序或其他纯 JavaScript 工具可以直接调用 `parseStemModel()`、`compileBlankRelations()` 和 `evaluateBlankRelations()`。运行时和外部工具必须复用这些实现，不允许 Compatibility Adapter、UI 或 RichText 再实现第二套 HTML 到 StemModel、跨空编译或求值逻辑。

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

```ts
interface CreatePaperOptions {
  hiddenAnswerPolicy?: 'clear' | 'keep'
  /** Unix 毫秒时间戳；省略时使用运行环境绝对时间 */
  initialTimestamp?: number
}

function createPaper(
  input: PaperInput,
  options?: CreatePaperOptions,
): Paper

interface Paper {
  dispose(): void
}
```

Core 只公开原子创建入口 `createPaper()`，不公开 `new Paper() + init()`、重复初始化或半成品 Paper。`PaperInput` 必须是宿主从 `paperJson` 或 `paperCodeJson` 选择并解析完成后包装成 `{ pageList }` 的原始试卷 Schema，不是 JSON 字符串、接口响应包装、裸 Page 数组、规范 Schema 或运行时对象。规则是 Paper 固有能力，不提供启用开关；合法规则自动纳入管理，只有条件满足时才激活。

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

RuleEngine、Time、Mark、AnswerLog 等运行时模块绑定单个 Paper 实例，由 Paper 统一创建和销毁；不得使用进程级共享实例。`paper.dispose()` 释放该实例持有的资源，销毁后不得继续响应事件。

QuestionFactory 必须返回已注册题型的有效领域对象。未知题型在归一化阶段已经局部降级，不允许 Factory 以空对象伪装 Question。题目 ID 冲突也不得静默覆盖 `questionMap`。

### 5.3 Paper 实例级订阅

订阅只观察 Paper 对外已提交的结果状态，不参与状态计算：

```ts
type Unsubscribe = () => void

interface AnswerChangeEvent {
  readonly type: 'answerChange'
  readonly questionIds: readonly QuestionId[]
}

interface QuestionStateChangeEvent {
  readonly type: 'questionStateChange'
  readonly questionIds: readonly QuestionId[]
}

interface ProgressChangeEvent {
  readonly type: 'progressChange'
  readonly pageIds: readonly PageId[]
}

interface StructureChangeEvent {
  readonly type: 'structureChange'
  readonly pageIds: readonly PageId[]
  readonly questionIds: readonly QuestionId[]
}

interface PaperEventMap {
  answerChange: AnswerChangeEvent
  questionStateChange: QuestionStateChangeEvent
  progressChange: ProgressChangeEvent
  structureChange: StructureChangeEvent
}

type PaperEvent = PaperEventMap[keyof PaperEventMap]

interface Paper {
  subscribe<K extends keyof PaperEventMap>(
    type: K,
    listener: (event: Readonly<PaperEventMap[K]>) => void,
  ): Unsubscribe

  subscribe(
    type: '*',
    listener: (event: Readonly<PaperEvent>) => void,
  ): Unsubscribe
}
```

事件语义：

- `answerChange`：一个或多个题目的过程态答案实际变化，包括用户命令、批量恢复、规则结果或隐藏策略造成的答案清理。
- `questionStateChange`：题目的可见性、禁用选项、完成状态、有效必答状态或自动题号等公开题目状态变化；这些字段首版不再拆成更细事件。
- `progressChange`：一个或多个 Page 的进度发生变化，同时表示对应 Paper 汇总进度已经更新。
- `structureChange`：页面、题目或选项顺序，以及例题前置、删除空页面等运行时结构发生变化。
- `'*'` 不是第五种事件，只让监听者接收上述任意事件。

一次公开写命令形成一个 PaperRuntime 事务。规则级联、隐藏答案清理、进度和自动题号重算全部完成并原子提交后，才同步通知监听者；回调读取到的必须是稳定终态。一次事务中每种事件最多发出一次，受影响 ID 去重并按当前 Paper 稳定顺序排列。多类事件同时发生时顺序固定为 `structureChange -> answerChange -> questionStateChange -> progressChange`。

状态没有实际变化时不通知，包括无效答案被完全忽略、重复清空和幂等结构命令。只读 API、validation、diagnostics 以及 Clock 的自然流逝不产生事件；规则激活、取消和内部队列步骤也不作为公共事件。`subscribe()` 不立即调用监听者，返回的取消函数幂等。每次通知使用当前监听者快照，回调内新增或取消订阅不改变本轮通知；`paper.dispose()` 清空所有监听者，之后不再通知。V0 不提供 Page/Question 订阅、进程级 emitter、字段级事件、选择器订阅或按 questionId 的订阅过滤；确有性能证据后再独立设计。

## 6. 单选题答案

单选题沿用普通题 `answerKey -> value` 契约，普通选择使用稳定作答点 `default`：

```ts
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

```ts
interface AnswerCommandResult {
  readonly diagnostics: readonly CoreDiagnostic[]
}
```

答案写入中的结构、ID、key 或局部值不匹配属于可恢复输入，不属于命令异常。写命令忽略无法应用的部分、保留并应用其余合法部分，并以只读 diagnostics 返回旁路信息；不抛异常、不调用 `console.error`、不发送全局错误事件，也不阻断用户继续作答。

### 7.1 Question API

```ts
interface Question {
  getAnswer(): QuestionAnswer | undefined
  getLegalAnswer(): QuestionAnswer | undefined
  setAnswer(answer?: QuestionAnswer): AnswerCommandResult
  clearAnswer(): AnswerCommandResult
}
```

- 所有答案 API 同步执行。
- `getAnswer()` 返回当前过程态答案；`getLegalAnswer()` 返回其中当前可保留的合法答案投影，没有任何合法作答点时返回 `undefined`。
- 单个作答点自身非法时只排除该点；依赖多个作答点的规则失败时排除该规则涉及的全部作答点，不影响未参与该规则的独立合法作答点。
- 合法答案可以是不完整答案。例如选中“其他”选项但其内部必填空尚未完成时，合法投影可以保留已选择的有效选项并排除非法或未完成的内部作答点。
- 返回结果与 Core 内部状态引用隔离。
- `setAnswer(undefined)` 等价于 `clearAnswer()`。
- `setAnswer()` 不保留调用方对象引用，也不修改调用方传入对象。
- 从 Paper 获取的 Question 已附着到该 PaperRuntime。其公共 `setAnswer()/clearAnswer()` 是事务命令门面：按稳定 questionId 委托所属 PaperRuntime 开启一次事务，再由运行时调用 Question 内部的局部答案应用原语。Question 不直接调用 RuleEngine、事件发布器或其他 Question；PaperRuntime 负责规则闭包、派生重算、原子提交和结果事件。Question 不能由调用方脱离 Paper 直接构造。

### 7.2 Paper API

```ts
interface GetAnswersOptions {
  includeHidden?: boolean
}

interface Paper {
  getAnswers(options?: GetAnswersOptions): AnswerMap
  getLegalAnswers(options?: GetAnswersOptions): AnswerMap
  setAnswers(answerMap: AnswerMap): AnswerCommandResult
}
```

- 三个方法均同步执行。
- `includeHidden` 默认 `false`；设为 `true` 时按当前运行时状态读取隐藏题，已被清空的答案不会恢复。
- Paper 按遍历范围调用对应 Question 方法并过滤 `undefined`，不解析题型答案体。
- 每次读取返回新的 `AnswerMap`，不得暴露内部可变引用。
- `setAnswers()` 只做全量替换：先清空全部题目，再向已知 Question 设置对应答案；输入中未出现的题保持空状态。
- 未知 question ID 和题型内部未知 key 被忽略并记录诊断，不进入运行时。Question 生成题型诊断，Paper 补齐 page/question 等定位后逐层汇总。
- 批量设置复用 Question 内部不触发跨题计算的答案应用原语。全部答案处理完成后，Paper 只统一执行一次规则闭包、`HiddenAnswerPolicy` 和其他派生状态重算，不暴露逐题回填的中间状态。
- PaperRuntime 调用的是 Question 内部局部答案应用原语，不递归调用公共 `question.setAnswer()`；因此 `paper.setAnswers()` 始终只有一个外层事务和一轮结果事件。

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

type PaperValidationResult =
  ValidationResult<QuestionValidationIssueBase>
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

### 8.3 Paper 校验 API

```ts
interface Paper {
  validate(): PaperValidationResult
}
```

`paper.validate()` 同步、无副作用，只校验当前运行时中应参与交卷的题目：可见必答题，以及已经开始作答的可见非必答题。隐藏题、例题、说明节点、不可作答节点和完全未作答的非必答题不进入结果。Paper 只补齐定位并稳定聚合 Question issues，不重新解释题型答案。

Core 不提供 `validatePaperAnswers()` 或 `ValidatePaperAnswersResult`。Node、浏览器或服务端在没有现成运行时时，使用同一个纯 TypeScript/JavaScript 流程创建临时 Paper，依次调用 `setAnswers()`、`validate()`、`dispose()`；这样离线校验与真实作答不会形成第二套规则和遍历实现。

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

跨题规则的持久化位置本期不变，仍从 `optionList[].rules` 及启用的 `otherOptionData.rules` 进入。`question.ruleList` / `isMutualRule` 是多选题内部互斥规则，不属于跨题规则；Step 2 只保留到 `raw`，到多选题批次再实现和测试。

Schema Adapter 负责识别历史物理结构并生成 Core 内部规范规则，但不解析运行时引用、不创建运行时图，也不执行规则。规则规范字段继续保留已有业务名称：

```ts
interface NormalizedOptionRules {
  target?: QuestionId
  visible: readonly {
    id: QuestionId
    visible: boolean
  }[]
  relate: readonly {
    id: QuestionId
    disabled: readonly OptionId[]
  }[]
}
```

不为纯重命名再引入 `jump`、`visibility` 或 `disable-options`。`show`、`visiable` 只存在于 Adapter 输入兼容层；RuleEngine 永远只读取 `target`、`visible`、`relate`。

RuleEngine 接收规范题目和规范规则定义，在当前 Paper 实例内完成引用解析、规则索引、依赖图构建和执行。V0 不单独公开 `RuleCompiler`；编译是 RuleEngine 的内部阶段，避免调用方理解或维护两套生命周期。

```text
选项上的历史规则字段
  -> Schema Adapter：清洗并生成 target / visible / relate
  -> RuleEngine：解析引用并建立当前 Paper 的运行时规则图
  -> PaperRuntime：根据答案事实计算受影响闭包并原子提交结果
```

- Adapter 不承担运行时图构建、级联顺序、答案清理或状态提交。
- Question 不解析跨题规则，也不通过全局事件询问自己是否可见。
- RuleEngine 只接收不可变规则定义和规则事实，产出待执行的规则结果；它不读取或写入 Question 内部状态，也不在队列中传递 Question 对象。
- PaperRuntime 是单个 Paper 的事务协调器，负责事实队列、影响闭包、级联、收敛检测和最终原子提交。Question 只处理答案及其他题内状态，并把由本题变化产生的新事实返回给 PaperRuntime。
- 不同 Paper 的规则索引、队列和执行状态完全隔离，不使用进程级 emitter 或共享单例。
- 规则引用未知题目或选项时跳过对应边并产生归一化诊断，不使整卷无法作答。
- 循环或无法收敛的规则不得导致无限执行；RuleEngine 保持最近一次完整稳定状态并产生诊断。
- 本阶段实现 `target`、`visible`、`relate` 的完整规则归一化、激活、取消、冲突聚合和级联能力；只是不提前实现其他题型如何产生触发事实或应用题内结果。后续每种题型落地时必须补齐相应 Adapter 和集成测试，无需重新设计规则引擎。

### 10.2 V0 规则语义

Core 保留已确认的旧业务规则语义，但不保留旧事件总线的执行机制：

- 选项选中后显示目标题目。
- 选项选中后隐藏目标题目。
- 跳转或目标区间规则优先于普通显隐规则。
- 选项关联规则可以禁用目标选项；已选选项变为禁用时，题型答案按当前规范重新校验和清理。

不同来源题目对同一目标题目的同一种显隐逻辑天然为 OR，不提供配置。`optionLogic` 只处理同一道多选题内部，多个选项对同一目标设置的同一类型显隐逻辑：全部为 `visible: true` 的显示组或全部为 `visible: false` 的隐藏组按 `and | or` 判断；显示与隐藏混合时分组独立激活，再走全局固定优先级。单条规则不受 `optionLogic` 影响。

同一目标同时收到多条规则时，执行优先级固定为：`target > 显示 > 隐藏 > 初始状态`。一次答案命令引发的规则级联完成后，Paper 才统一提交可见性、禁用状态、`HiddenAnswerPolicy` 副作用、进度和自动题号，对外不暴露中间状态。规则取消后必须从当前全部激活规则重新聚合，不能依赖事件到达顺序或简单反转上一次结果。

规则兼容必须通过特征测试证明语义，而不是对旧组件事件调用顺序逐行复刻。未来规则外置或新增 Paper 级持久化结构属于独立版本化变更。

## 11. Schema 结构工具与运行时乱序

### 11.1 API 边界

乱序是调用方主动调用的 Paper 能力，不在 `createPaper()` 时隐式执行。V0 只公开一个乱序入口：

```ts
type RandomSource = () => number

interface PaperShuffleOptions {
  page: boolean
  question: boolean
  option: boolean
  /** 每次返回 [0, 1)；省略时使用 Core 默认随机源 */
  random?: RandomSource
  /** 仅在 option=true 时生效 */
  excludeQuestionIds?: readonly QuestionId[]
}

interface StructureOperationResult {
  readonly changed: boolean
}

interface Paper {
  hasRules(): boolean
  removeAllRules(): StructureOperationResult
  shuffle(options: PaperShuffleOptions): StructureOperationResult
  moveExamplesToFront(): StructureOperationResult
  removeEmptyPages(): StructureOperationResult
}
```

三个乱序范围开关均为必填。多范围同时开启时按 `page -> question -> option` 在同一副本中执行并原子提交；`question: true` 处理每个页面的直接题目，`option: true` 遍历题目树并处理所有支持选项乱序的题目。`excludeQuestionIds` 只排除指定题目的选项乱序，不排除题目本身。

不公开 `shufflePages()`、`shuffleQuestions()`、`shuffleOptions()`、`reorder()` 或逐节点排序谓词。`hasRules()` 和 `removeAllRules()` 让宿主显式决定乱序前是否保留规则；`shuffle()` 自身不检查、拒绝、忽略或删除规则，规则继续按稳定 ID 关联，正向引用仍以初始规范结构校验。

`moveExamplesToFront()` 仅根据规范化后的 `question.isExample === true` 判断例题，在每个同级题目列表内稳定前置，不跨页面，并保持例题之间和普通题之间的相对顺序。它不根据 `exampleAnswer`、标题、题型或必答状态推断。`removeEmptyPages()` 只删除当前没有题目的页面，默认不执行。

### 11.2 Schema Visitor 与删除工具

无状态、不依赖 Paper/Page/Question 运行时，并且存在独立使用场景或可被多个模块复用的行为，必须提升为包级纯工具。Schema 题树遍历和按题型删除遵循该原则，不挂在 Paper 实例上。

```ts
interface PaperSchema {
  readonly pageList: readonly PageSchema[]
}

interface PageSchema {
  readonly pageId: PageId
  readonly questionList: readonly QuestionSchema[]
}

interface QuestionSchema {
  readonly id: QuestionId
  readonly type: QuestionType
  readonly questionList?: readonly QuestionSchema[]
}

interface QuestionPath<Q, P> {
  readonly node: Q
  readonly parent: Q | undefined
  readonly page: P
  readonly pageIndex: number
  readonly questionIndexPath: readonly number[]

  remove(): void
  replaceWith(question: Q): void
  skipChildren(): void
  stop(): void
}

interface QuestionVisitor<Q, P> {
  enter?(path: QuestionPath<Q, P>): void
  exit?(path: QuestionPath<Q, P>): void
}

function visitQuestions(
  input: PaperInput,
  visitor: QuestionVisitor<QuestionInput, PageInput>,
): PaperInput

function visitQuestions(
  schema: PaperSchema,
  visitor: QuestionVisitor<QuestionSchema, PageSchema>,
): PaperSchema

function removeQuestionsByType(
  input: PaperInput,
  types: readonly QuestionType[],
): PaperInput

function removeQuestionsByType(
  schema: PaperSchema,
  types: readonly QuestionType[],
): PaperSchema
```

`visitQuestions()` 是唯一理解 Schema 子题字段和层级的实现。它按页面顺序、同级数组顺序执行深度优先先序遍历；`enter` 可修改当前路径控制状态，未移除且未跳过的节点随后遍历子题，最后调用 `exit`。`remove()` 删除当前节点及整棵子树，`replaceWith()` 替换当前节点，`skipChildren()` 只跳过其后代，`stop()` 终止整次访问。

工具不修改输入。遍历栈在同一次 DFS 回溯时自底向上重建发生变化的祖先和页面；未变化分支保持引用，不再进行第二次题树遍历。`removeQuestionsByType()` 是调用 `visitQuestions()` 并在命中时执行 `path.remove()` 的薄封装。删除说明题使用 `removeQuestionsByType(input, [QuestionType.Paragraph])`，不提供 `removeParagraphs()`，也不为删除需求提前实现 Paragraph 运行时。

删除后的空页面继续保留。删除导致的悬空规则由后续 `createPaper()` 的 Adapter 诊断并忽略；Schema 工具不构建 RuleEngine，也不把运行时规则知识耦合进 Visitor。Core 不再提供 `walkQuestions()`、`traverseQuestionTree()`、`transformQuestionTree()` 或 `paper.removeQuestionsByType()` 等第二套遍历入口。

### 11.3 确定性和状态保持

- 乱序算法接受 Core 规定的随机源参数；测试和需要可复现结果的宿主可以传入确定性随机源。随机源返回非有限数或 `[0, 1)` 之外的值属于调用误用，命令抛异常且保持原子性。
- 运行时结构操作只改变顺序或显式删除空页面，不改变节点 ID，答案始终随节点身份保留。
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
- 快照不保存业务操作意图，例如“应删除段落说明”；业务必须在 `createPaper()` 前通过 Schema 纯工具完成题树裁剪。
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
- `question.setAnswer()`、`question.clearAnswer()` 和 `paper.setAnswers()` 返回各自当前调用产生的只读 diagnostics，并由 Question 到 Paper 逐层补充定位和汇总。
- `restoreSnapshot()` 返回 `structureRestored` 和当前调用产生的只读 diagnostics。
- Paper 不维护累计诊断池，也不发送全局诊断事件。

### 13.3 异常与原子性

V0 不提前建立自定义 Error 继承体系或错误码。根输入不合法、答案以外的调用参数违反公开契约，或内部不变量失败时直接抛出常规异常，并保证操作原子性：创建失败不返回半成品 Paper，运行时命令失败保留命令前完整状态。内部不变量失败是指 Core 自己产生了按设计不可能出现的状态，例如索引指向不存在的已提交节点、同一命名空间提交重复 ID、事务提交后规则图与规范结构不一致；它不是用户回填了错误答案。

题目局部脏数据、未知题型、未知规则引用、答案结构或 ID/key/value 不匹配，以及快照局部不匹配属于诊断，不得升级成使整个作答运行时崩溃的异常。答案命令尤其不得因为可恢复数据问题回滚已经成功应用的其他答案部分。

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

### 15.1 冻结前联合复检追加决策

| # | 已确认问题 | 覆盖章节 |
|---|---|---|
| 1 | 完整题型枚举、未知题型过滤、空页、规则检查/删除和单一乱序入口 | §3、§11 |
| 2 | `target/visible/relate` 规范语义、兼容清洗、`optionLogic` 和完整规则引擎 | §4、§10 |
| 3 | Page/Question/Option/Blank 分命名空间整卷唯一 ID | §3 |
| 4 | `createPaper()` 原子生命周期、PaperInput 和 CreatePaperOptions | §2、§5 |
| 5 | Question/Paper 答案命令逐层诊断和可恢复失败语义 | §7、§13 |
| 6 | `paper.validate()` 及取消独立答案校验函数 | §8 |
| 7 | 包级纯工具原则、唯一 Schema Visitor 和按题型删除工具 | §11 |
| 8 | Core 独立富文本语义解析器、六类 BlankDefinition、跨空编译/求值、QuestionDefinition 调用边界和外部工具复用 | §4.3 |
| 9 | 四类 Paper 实例级结果事件、通配订阅和事务通知语义 | §5.3 |

冻结前联合复检 9 项已经全部确认并覆盖；详细设计、测试设计和追踪矩阵的最终联合复检已通过，并由项目负责人确认冻结。
