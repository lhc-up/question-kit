# UI 跨阶段讨论输入

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md`

## 6. wj-ui 单套 Options API 兼容方案（已确认）

### 6.1 源码目录

```text
wj-ui/
├── src/
│   ├── internal/                   # 包内实现，不开放 subpath export
│   │   ├── vue-compat/             # Vue2/3 公共组件约束；不导入 vue
│   │   │   ├── createQuestionComponent.ts
│   │   │   ├── lifecycle.ts
│   │   │   ├── componentOptions.ts
│   │   │   └── index.ts
│   │   └── bindings/               # 框架无关的 UI 状态/命令桥
│   │       ├── base/
│   │       │   ├── QuestionBinding.ts
│   │       │   ├── snapshots.ts
│   │       │   └── index.ts
│   │       └── questions/
│   │           └── single/
│   │               ├── createSingleAnswerBinding.ts
│   │               ├── createSingleEditBinding.ts
│   │               └── createSingleCodingBinding.ts
│   ├── questions/                  # 单套跨版本 SFC
│   │   └── single/
│   │       ├── Answer.vue
│   │       ├── Edit.vue
│   │       ├── Coding.vue
│   │       ├── props.ts
│   │       └── index.ts
│   ├── shared/
│   ├── richtext/
│   ├── shell/
│   ├── styles/
│   │   ├── tokens.css
│   │   └── index.css
│   ├── index.ts
│   └── shell.ts
├── tests/
│   ├── unit/
│   ├── contract/
│   └── fixtures/                   # Vue 2.6 / 2.7 / 3 隔离消费者
└── package.json
```

- `internal/bindings/` 只依赖 `wj-core` 和纯 TypeScript，不依赖 Vue、DOM 或测试框架。
- `internal/vue-compat/` 生成普通 Options API 对象，不 import `vue` 或任何跨版本桥接库。
- `questions/` 的 SFC 脚本保持薄层；复杂派生状态和业务命令放在 binding。
- 题型仍按 `questions/<type>/{Edit,Answer,Coding}.vue` 组织，不因 Vue 版本复制目录。

### 6.2 发布目录

```text
dist/
├── index.js
├── index.d.ts
├── shell.js
├── shell.d.ts
├── questions/<type>/*.vue          # template 保留，script 为普通 JS
├── internal/vue-compat/*.js
├── internal/bindings/**/*.js
├── types/
└── style.css
```

- binding/controller 编译为 JavaScript 和声明文件。
- SFC 模板由宿主自己的 Vue compiler 生成对应 Vue2/Vue3 render function。
- SFC 只引用包内已编译 JavaScript；发布物不要求宿主处理 TypeScript。
- `internal/` 只供包内相对引用，不作为公开 subpath export。

### 6.3 Binding 契约伪代码

```ts
interface QuestionBinding<ViewState, Commands, Context> {
  getSnapshot(): ViewState
  subscribe(listener: (next: ViewState) => void): () => void
  updateContext(next: Context): void
  readonly commands: Commands
  dispose(): void
}
```

```ts
function createSingleAnswerBinding(context) {
  let snapshot = buildSnapshot(context)
  const listeners = new Set()

  function publish() {
    snapshot = buildSnapshot(context)
    listeners.forEach(listener => listener(snapshot))
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    updateContext(next) {
      context = next
      publish()
    },
    commands: {
      select(optionId) {
        if (context.readonly) return
        context.question.setAnswer({ default: [optionId] })
        publish()
      }
    },
    dispose() {
      listeners.clear()
    }
  }
}
```

### 6.4 SFC 薄层约定

- 每个题型仍只有一套 Edit.vue、Answer.vue、Coding.vue。
- SFC 使用普通 script，不使用 script lang=ts。
- SFC 只负责把 viewState 渲染为模板，并把用户事件转发给 binding.commands。
- TypeScript 只存在于 internal 下的预编译模块；源码与发布目录保持同构，构建后 SFC 通过同一相对路径引用 JavaScript，无需重写 import。
- SFC 原样复制进发布物，模板由宿主已有的 Vue compiler 编译成对应版本的 render function。

### 6.5 跨版本语法边界

- 只使用 Vue 2.6 与 Vue 3 都支持的 Options API。
- 不使用 setup、defineComponent、JSX、filters、.native、.sync 或依赖 emits 声明的行为。组件级 v-model 可以采用统一的 modelValue/update:modelValue 契约。
- 模板使用显式 value 或 checked 绑定和事件；避免在同一元素同时使用 v-if 与 v-for。
- viewState 初始声明完整键集合，更新时整体替换快照，规避 Vue 2 动态新增属性的响应式限制。
- beforeDestroy 与 beforeUnmount 调用同一个幂等清理函数；binding 与订阅句柄保存在非响应式私有字段中。

当前状态：用户已确认采用候选 A，后续详细设计以此目录分层和兼容策略为基线。

### 6.6 Options API 组件工厂伪代码

```ts
function createQuestionComponent(definition) {
  function dispose(vm) {
    vm._wjStop?.()
    vm._wjBinding?.dispose()
    vm._wjStop = undefined
    vm._wjBinding = undefined
  }

  return {
    name: definition.name,
    props: definition.props,
    data() {
      return {
        // 初始对象包含完整键集合；后续只整体替换。
        viewState: definition.createInitialViewState()
      }
    },
    created() {
      const binding = definition.createBinding({
        question: this.question,
        readonly: this.readonly
      })

      // binding 不进入 Vue2 observable / Vue3 proxy。
      Object.defineProperty(this, '_wjBinding', {
        configurable: true,
        writable: true,
        value: binding
      })

      this.viewState = binding.getSnapshot()
      this._wjStop = binding.subscribe(next => {
        this.viewState = next
      })
    },
    watch: definition.watch,
    methods: definition.methods,
    beforeDestroy() {
      dispose(this)
    },
    beforeUnmount() {
      dispose(this)
    }
  }
}
```

## 7. 未来按 Vue 版本拆分的演化成本（讨论中）

### 7.1 当前判断

- 只要持续保持“框架无关 binding + 薄 SFC + 集中 vue-compat 适配层”，未来拆分的初始成本为中低，不需要重写题型业务逻辑。
- 需要分叉的主要是 SFC、Vue 生命周期适配、组件库集成和版本专属交互；binding、wj-core 契约、状态快照、样式 token 和大部分行为测试可以继续共享。
- 如果在当前阶段让 Vue API 渗透进 binding，或让 SFC 直接修改 wj-core 内部状态，未来拆分成本会显著升高。

### 7.2 仓库与分支判断

- 不推荐用长期 Vue2/Vue3 分支承载持续演化。初次分叉简单，但修复回合并、版本发布、变更追踪和防止行为漂移的长期成本高。
- 若确实需要独立演化，推荐两个独立包/仓库，共享一个框架无关 foundation 包；这样依赖和发布边界明确，也允许两个版本按不同节奏升级。
- 在真正拆分前，不提前创建 foundation 包；当前 internal/bindings 保持可提取边界即可，避免过早增加包管理成本。

### 7.3 推荐的未来形态

```text
wj-ui-foundation/       # binding、快照、命令契约、共享行为测试、样式 token
wj-ui-vue2/             # Vue2 SFC、Vue2 生命周期和组件库适配
wj-ui-vue3/             # Vue3 SFC、Composition API 或 Vue3 专属能力
```

### 7.4 建议触发条件

满足以下任一条件再启动拆分评审：

- Vue3 专属能力能明显降低复杂度，但公共语法子集阻碍实现。
- Vue2 与 Vue3 的组件库、富文本或弹层实现已经需要大量条件分支。
- 同一个题型中版本专属代码超过薄 SFC/适配层，并开始污染 binding。
- Vue2 进入只维护状态，而 Vue3 仍有高频功能演进，需要独立发布节奏。

当前结论状态：用户已确认未来需要拆分时采用独立包/仓库，不采用长期 Vue 版本分支；具体拆分时点仍由触发条件决定。

## 8. 对 Vue3 宿主使用新 API 的影响

### 8.1 结论

- 不限制 Vue3 宿主使用 Composition API、script setup、Pinia、Teleport、Suspense 等新 API。
- 公共语法子集只约束 wj-ui 自身的跨版本 SFC，以及宿主与 wj-ui 之间的 props、events、slots 和安装接口。
- wj-ui 不打包 Vue，Vue 必须保持 peerDependency 并在构建时 external；运行时使用宿主提供的 Vue 版本。
- Vue3 宿主可以用新 API 组织页面和状态，再通过普通 props/events 使用 wj-ui。
- 当前兼容包本身不公开依赖 Vue3 的 composable。确实需要 Vue3 专属 UI API 时，再通过未来的 wj-ui-vue3 包提供。

### 8.2 推荐接入边界

```vue
<script setup>
import { computed, shallowRef } from 'vue'
import { WjSingleAnswer } from '@company/wj-ui'

const question = shallowRef(loadQuestion())
const readonly = computed(() => question.value.isSubmitted)
</script>

<template>
  <WjSingleAnswer
    :question=question
    :readonly=readonly
    @change=handleChange
  />
</template>
```

以上宿主代码可以完全采用 Vue3 写法；WjSingleAnswer 内部仍使用跨版本 Options API，对宿主透明。

### 8.3 安装与组件注册

- 优先提供具名组件导出，Vue2/Vue3 宿主都可按自己的方式局部或全局注册。
- 如提供插件，install 只依赖 Vue2 构造器与 Vue3 App 都具备的 component(name, component) 结构能力，不在公共类型中泄漏 Vue2/Vue3 专属类型。
- 不提供要求宿主调用 Vue.use 或 app.use 才能正常工作的隐式全局状态。

当前结论状态：候选约束，等待确认。

### 8.4 组件 v-model 更正与统一方案

- Options API 支持组件 v-model；此前将其列为禁用项不准确，现已更正。
- Vue2 默认使用 value/input，但允许通过 model 选项自定义 prop 和 event。
- Vue3 默认使用 modelValue/update:modelValue。
- 因此公共 Options API 组件可声明 Vue2 model 选项，并直接采用 Vue3 的默认命名：

```js
export default {
  model: {
    prop: 'modelValue',
    event: 'update:modelValue'
  },
  props: {
    modelValue: null
  },
  methods: {
    commit(nextValue) {
      this.$emit('update:modelValue', nextValue)
    }
  }
}
```

Vue2 读取 model 选项完成映射；Vue3 忽略该兼容选项并按默认契约工作。两端宿主都可以写 WjComponent v-model=value。

需要另行决定的是状态所有权，而不是 Options API 能力：

- 若 question 对象及其 answer 是唯一事实来源，组件通过 binding.commands 修改 question 并发出 change，v-model 只是重复通道。
- 若采用受控组件模型，则 question 提供题目定义，answer 通过 modelValue 输入并以 update:modelValue 输出；这会改变当前 QuestionBinding 的上下文和命令契约。

最终结论：

- 本轮讨论只是澄清 Options API 对 v-model 的支持能力，不代表要求 wj-ui 引入 v-model。
- wj-ui 公共组件 API 不使用 v-model，也不提供 value/input 或 modelValue/update:modelValue 双向绑定协议。
- question.answer 继续作为答案状态的唯一事实来源，用户操作经 binding.commands 更新 question。
- 组件使用显式领域事件通知宿主；事件名称、触发时机和 payload 在组件公共 API 章节继续设计。
- 保留本节统一 v-model 方案仅作为技术论证，不进入实施范围。

当前结论状态：用户已确认。

## 9. 组件事件 API（候选，未确认）

### 9.1 现状依据

- 现有 singleQuestion 通过 computed setter 直接修改 props.answer.answerData。
- 父级 questionFrame 通过 refs 调用各题型 getAnswer/getLegalAnswer 收集答案。
- 题型显式向上发出的主要是 on-log，状态变更事件没有形成稳定公共契约。
- 新架构已冻结 Question/Paper 的 getAnswer/getLegalAnswer 和实例级 core 事件，因此 UI 不应继续承担答案收集入口。

### 9.2 方案比较

- 方案 A：Answer/Edit/Coding 分别使用 answer-change、question-change、coding-change。语义直观，但动态题型容器需要维护三套监听和转发。
- 方案 B：三种组件面统一发出 change，payload 用 surface 和 action 区分；另设 interaction 承载不一定改变状态的日志行为。推荐。
- 方案 C：组件不发 change，只让宿主订阅 Paper core 事件。最纯粹，但局部组件接入和表单集成不方便，宿主也难区分直接用户操作与规则/回填变化。

### 9.3 推荐事件契约

```ts
type QuestionSurface = 'answer' | 'edit' | 'coding'

interface QuestionChangeEvent<TCurrent = unknown> {
  readonly questionId: string
  readonly surface: QuestionSurface
  readonly action: string
  readonly current: Readonly<TCurrent>
}

interface QuestionInteractionEvent<TDetail = unknown> {
  readonly questionId: string
  readonly surface: QuestionSurface
  readonly action: string
  readonly detail?: Readonly<TDetail>
}
```

- change 只在 UI command 成功造成领域状态变化后触发，不因外部 setAnswers、规则联动或回显而反向触发，避免事件环。
- answer 面的 current 是 QuestionAnswer 或 undefined；edit/coding 面使用各自规范化快照，不传 DOM Event 和组件实例。
- interaction 用于选项点击、输入框失焦、媒体操作等行为记录，即使状态未改变也可触发；宿主可将它映射到旧 on-log。
- payload 是事件发生时的只读快照，不暴露内部 binding、viewState 或可继续修改的 question 引用。
- action 使用领域词，如 select、clear、input、option-add；不使用 click、on-change 等组件库或 DOM 词汇。

### 9.4 命令与事件顺序

```text
DOM event
  -> binding.commands.select(optionId)
  -> question.setAnswer(next)
  -> core answer/rule events and binding snapshot refresh
  -> SFC emits change(payload)
```

binding command 返回 QuestionChangeEvent 或 undefined；undefined 表示只读、无实际变化或命令被拒绝，SFC 不发 change。

### 9.5 宿主读取状态

- 即时局部响应使用组件 change 事件。
- 试卷级联动、进度和程序化变化订阅 Paper 实例事件。
- 保存/提交直接调用 paper.getAnswers/getLegalAnswers，不调用组件 refs。

当前结论状态：用户已确认方案 B，即统一 change + 独立 interaction。

## 10. Edit 与 Coding 的真实依赖边界

### 10.1 Edit 边界（已确认）

- Edit 是题目 Schema 的编辑表单，不接收也不创建 wj-core Question 作答实例。
- Edit 不订阅答案、规则、显隐、进度等作答运行时事件。
- Edit 的输入是规范化 QuestionSchema；用户修改通过显式 change 事件输出 schema patch 或新快照，具体受控方式在 Edit API 章节确定。
- 因此原“Edit/Answer/Coding 都通过 QuestionBinding 包装 Question 实例”的假设需要修正。

### 10.2 Coding 现状事实

- Coding 复用题目展示样式，但不允许作答交互。
- 编码输入会出现在题目、选项、其他选项填空、普通填空、分组及分组选项等语义位置。
- 现有编码逻辑包含单值格式校验、全卷唯一性、特定编码前 8 位冲突、默认 aN 生成、批量导入及清空。
- paperCodeJson 当前是 paperJson 的全量副本加编码字段，编码字段存在裸 code、blankCodeList.value、codeList.code 三种形态。
- 这些规则目前散落在 codingManual、题型 SFC 和 questionUtil，并包含 DOM 驱动赋默认值等实现。

### 10.3 方案比较

- 方案 A：Coding 逻辑全部写在 wj-ui。实现直接，但领域规则、全卷校验和默认生成会与 Vue 绑定，难以单测、复用和保证多宿主一致。
- 方案 B：把 Coding 能力加入每个作答 Question 实例。可复用 core，但会让 Answer 运行时承担与作答无关的编码职责，污染答案模型和规则事件。
- 方案 C：wj-core 提供纸级 CodingDocument/CodingModel；wj-ui Coding 组件消费 Schema 和对应编码槽。推荐。它不是有生命周期和订阅职责的 session。

### 10.4 推荐职责

```text
wj-core/coding
  - CodingDocument + CodingItem
  - setCode / clearCodes / generateCodes
  - validateCodes
  - CodingSnapshot
  - 不依赖 Vue、DOM，不进入 AnswerMap

wj-core/adapters/legacy-coding
  - serializePaperCodeJson(basePaperJson, codingSnapshot)
  - 输出新的 legacy paperCodeJson 副本，不原地回写 schema
  - 集中处理裸 code、blankCodeList.value、codeList.code 等历史形态

wj-ui/questions/<type>/Coding.vue
  - 独立实现该题型的编码面模板和样式
  - 禁止所有作答命令
  - 根据 CodingItem.location 把输入框放到对应题目元素旁
  - 调用 CodingDocument 操作并发出 change
  - 展示校验结果，不实现校验规则

宿主
  - 创建/持有一个纸级 CodingDocument
  - 负责加载和保存
  - 调用 core legacy serializer 生成 paperCodeJson，再交给后端接口
```

### 10.5 CodingDocument 候选契约

```ts
type CodingItemKind =
  | 'question'
  | 'option'
  | 'blank'
  | 'group'
  | 'group-option'

interface CodingItem {
  readonly id: string
  readonly questionId: string
  readonly location: {
    readonly kind: CodingItemKind
    readonly targetId: string
  }
  readonly code: string
  readonly order: number
}

interface CodingDocument {
  readonly items: readonly CodingItem[]
}

setCode(document, itemId, code): CodingDocument
clearCodes(document, scope?): CodingDocument
generateCodes(document, options?): CodingDocument
validateCodes(document, policy?): readonly CodingIssue[]
```

- CodingDocument 是数据模型，不持有订阅器、生命周期或 Paper/Question 作答事件。
- 操作优先设计为纯函数：输入旧 document，返回新 document；UI 是否保留本地草稿由 Coding 页面设计决定。
- CodingItem 表示一个需要填写、生成或清除编码的位置，不是 Vue slot。
- location 只说明编码属于哪一个题目元素，不表达 DOM 选择器、像素位置或 Vue ref。
- 编码规则属于 core/coding；输入框布局、焦点、错误文案展示属于 wj-ui。
- legacy paperCodeJson 的序列化属于 wj-core 显式出站适配，不属于 wj-ui，也不由各宿主重复实现；这会细化此前“adapter 仅入站”的冻结边界，确认后需同步主架构文档。
- 前 8 位规则等已发现语义疑点的规则，在实现前仍需业务确认，不能直接复制旧 bug。

### 10.6 组件复用方式

- 用户确认 Coding 与 Answer 不共享组件，也不抽取 Presentation/Layout。
- 每个题型的 Edit.vue、Answer.vue、Coding.vue 独立实现；允许视觉结构存在受控重复，避免三个变化方向因抽象重新耦合。
- 只复用真正稳定且无题型语义的基础设施，如 RichTextRenderer、ResourceView、CodingField 和样式 token。

### 10.7 是否按题型创建 core coding 文件

- 不为每个题型预建 coding 文件或 CodingQuestion 子类。
- legacy adapter 把历史字段归一成统一 CodingItem[]；core/coding 只按 item 执行生成、清除、更新和校验。
- 暂不设计 mapper 抽象，也不创建 mappers 目录；normalize/serialize 内部用直接、可测试的遍历代码完成转换。

```text
wj-core/src/coding/
  types.ts
  setCode.ts
  clearCodes.ts
  generateCodes.ts
  validateCodes.ts

wj-core/src/adapters/legacy-coding/
  normalize.ts
  serialize.ts
```

- 只有将来某题型出现无法由通用 CodingItem 表达的独立编码语义时，才增加该题型 strategy；不提前创建空文件。
- 题型专属的输入位置和布局始终在 wj-ui/questions/<type>/Coding.vue，不进入 core。

### 10.8 历史数据转换的直观含义

```text
旧 paperCodeJson 中：
  question.code = a1
  question.blankCodeList[blank-1].value = a2
  group.option.codeList[blank-2].code = a3

normalize 后：
  CodingItem(question, question-id, a1)
  CodingItem(blank, blank-1, a2)
  CodingItem(group-option, blank-2, a3)

serialize 时：
  根据 CodingItem.location 写回新的 paperCodeJson 副本中的原历史位置
```

- normalize 只在加载 legacy paperCodeJson 时使用。
- wj-ui 与 core/coding 日常操作只看 CodingItem，不再判断 value/code 等历史字段差异。
- serialize 只在调用现有后端保存接口前使用；未来后端若接受规范化 CodingDocument，这层可以移除。

当前结论状态：本节 CodingDocument + CodingItem、legacy normalize/serialize 和通用 coding 操作方案已被用户否决，不进入最终设计。Edit 边界及 Coding/Answer 不共享 Presentation 仍有效。

## 11. Coding 最终边界修正（已确认）

### 11.1 数据归属

- 不定义 CodingSlot、CodingItem、CodingDocument 或独立编码状态容器。
- code 保留在各题型 QuestionSchema 的原字段和原层级中，不从题目结构抽取。
- 当前 paperCodeJson 结构就是编码面的输入和保存契约，不做 normalize/serialize，不改变后端格式。
- 当前不处理所谓“历史编码格式迁移”；此前 legacy-coding 目录提议取消。

### 11.2 core 职责

- wj-core 不给作答 Question 实例增加 coding 能力。
- 每个题型按自身 schema 结构提供需要的纯函数，例如生成、清除、修改和校验 code。
- 纯函数直接读取/更新该题型 schema；是否采用原地修改或返回新 schema，在函数签名章节确定。
- 不要求所有题型预建空 coding 文件；只有存在编码行为的题型才创建。

```text
wj-core/src/questions/
  single/
    schema.ts
    coding.ts
  multiple/
    schema.ts
    coding.ts
  table/
    schema.ts
    coding.ts
  ...

wj-core/src/coding/
  generatePaperCodes.ts
  clearPaperCodes.ts
  validatePaperCodes.ts
```

### 11.3 题型函数候选

```ts
generateSingleCodes(schema, allocator): SingleQuestionSchema
clearSingleCodes(schema): SingleQuestionSchema
setSingleCode(schema, location, code): SingleQuestionSchema
validateSingleCodes(schema): readonly CodingIssue[]
```

- location 是单选题函数自己的参数类型，只表达单选题支持的位置；它不是跨题型统一模型。
- 多选、表格、填空等题型分别定义自己的参数和遍历方式，不要求共享统一 code target 接口。
- 纸级默认编码生成只负责遍历题目并提供 allocator，使 a1、a2 等编号在全卷连续；具体写到哪个字段由题型函数决定。
- 纸级清除调用各题型 clear 函数。
- 如需全卷重复校验，题型函数可临时遍历并返回或访问 code 值；这不是把 code 抽取成新的持久化数据模型。

### 11.4 UI 与保存

- 每个 wj-ui questions/<type>/Coding.vue 直接按本题型 schema 渲染编码输入框，不依赖 Answer.vue 或共享 Presentation。
- Coding.vue 调用对应题型 coding 纯函数，再发出 change；不创建 wj-core Question 作答实例。
- 宿主持有完整编码 schema/paperCodeJson，并把当前结构原样提交现有保存接口。
- 不存在“统一保存编码数据”或把统一结构再转换回 paperCodeJson 的步骤。

### 11.5 调用示意

```text
Single/Coding.vue 输入变化
  -> setSingleCode(singleSchema, location, code)
  -> 得到更新后的 singleSchema
  -> emit change
  -> 宿主更新完整 paperCodeJson
  -> 保存时原样提交 paperCodeJson
```

当前结论状态：本节关于“不做 normalize”及直接操作 paperCodeJson 的表述已被后续澄清修正，最终边界见第 12 节。

## 12. 对照冻结架构后的数据流修正

### 12.1 Normalize（已确认）

- normalize 的职责是兼容题型属性，不区分 answer 面与 coding 面。
- paperJson 与 paperCodeJson 进入同一套默认 normalize 管道，输出 CorePaperDraft。
- code 只是题型 schema 中的个别字段，通常原样随题型数据进入 draft；不抽取、拉平或创建独立 coding 读模型。
- 取消专门把 code 三种位置归一成统一结构的 normalizeCodes 设计；其他题型属性兼容仍按 D-098 对输入副本执行。
- normalize 不修改宿主原对象，也不改变后端 paperJson/paperCodeJson 契约。

### 12.2 三个面的数据所有权（已确认）

```text
Answer:
  normalized CorePaperDraft -> Paper/Question runtime -> AnswerMap
  不输出结构化 paperJson

Edit:
  normalized QuestionSchemaDraft -> 表单编辑 -> 新 QuestionSchema
  业务接收新 schema 并保存

Coding:
  normalized CorePaperDraft（含原位置 code 字段）-> 编码编辑 -> 新 CorePaperDraft
  业务接收新 schema 并保存为 paperCodeJson
```

- D-101 的“不回写宿主对象”仍保留：normalize 和 UI 都不原地修改输入引用。
- 需要修订的是 D-101 对编辑面的输出描述：Edit/Coding 通过 change 输出新的 schema，由业务决定保存；这不是 core runtime 回写原输入。
- Edit/Coding 输出仍保持业务当前可保存的 schema 结构，不增加 code 转换或反向 serializer。

### 12.3 Coding 是否使用 Paper/Question 实例

方案 A：使用 Answer runtime Paper/Question。

- 优点：直接获得 Page/Question 对象和遍历能力。
- 缺点：同时引入 RuleEngine、AnswerMap、进度、显隐、交卷校验、续答和运行时事件；Coding 不需要这些能力，且运行时显隐可能妨碍编码手册展示完整卷子。

方案 B：直接使用 normalized CorePaperDraft。推荐。

- Coding 页面壳遍历 draft.pages/questions 渲染整卷或当前页。
- 各题型 Coding.vue 接收本题型 QuestionSchema，调用 question/<type>/coding.ts 后发 change。
- 分页、当前页和滚动属于 wj-ui Coding 页面壳状态，不需要 core Paper runtime。
- code 始终保留在题型 schema 原位置，最终汇总为一份新的 CorePaperDraft。

方案 C：创建轻量 PaperSchemaController。

- 只包装 draft 的页题遍历和变更聚合，不包含答案/规则能力。
- 只有 plain draft 在实际实现中明显导致重复编排时再引入；当前阶段不预建。

### 12.4 D-105 修订候选

```text
Answer.vue -> AnswerBinding -> core BaseQuestion runtime
Edit.vue   -> QuestionSchemaDraft -> change(new QuestionSchema)
Coding.vue -> QuestionSchema in CorePaperDraft
           -> per-type coding functions
           -> change(new QuestionSchema)
```

- QuestionBinding 只属于 Answer/Preview，不再作为 Edit/Coding 的统一依赖。
- Preview 仍是 Answer + readonly。
- 该修订会替换当前 D-105 的 blanket 描述，确认后需同步 03-架构设计.md、03-架构设计-ui.md 和 03-架构设计-core.md。

### 12.5 已确认的其他约束

- core 目录使用单数 question/<type>/coding.ts。
- wj-ui 保持 questions/<type>/{Edit,Answer,Coding}.vue。
- Coding 与 Answer 不共享组件，也不抽 Presentation。
- code 不进入 AnswerMap。
- 不预建空 coding 文件；题型确有编码逻辑时才创建。

当前结论状态：normalize、编辑面输出所有权、Edit 无实例及 12.5 已确认；CorePaperDraft 命名与 coding core 职责已被第 13 节进一步收缩。

## 13. Schema 与最小 Coding 工具边界（候选）

### 13.1 CorePaperDraft 澄清

- 当前架构只把 CorePaperDraft 列为 core/schema/paper.ts 中的类型和 adapter 输出，没有定义它区别于 PaperSchema 的独立语义。
- 最终设计不把 CorePaperDraft 暴露为 Coding 公共模型，建议统一为：

```text
RawPaperInput
  -> normalize
  -> PaperSchema
       -> createPaperRuntime()        # Answer
       -> createPaperSchemaDraft()    # Coding

QuestionSchema
  -> createQuestionSchemaDraft()      # Edit
```

- PaperSchema/QuestionSchema 是 wj-core 导出的规范数据契约。
- PaperSchemaDraft/QuestionSchemaDraft 是 Edit/Coding 持有的可编辑副本，不是 Paper/Question 运行时实例。

### 13.2 core coding 工具的最小职责

- core 不创建 CodingSession、CodingDocument 或 coding 状态。
- core 不生成 a1/a2 等具体 code 值，不负责保存，也不处理用户逐项输入。
- 每个有编码行为的题型只提供位置枚举和按位置赋值工具；它知道字段位置，不决定写入什么值。

```ts
type SingleCodeLocation =
  | { kind: 'question' }
  | { kind: 'option'; optionId: string }
  | { kind: 'blank'; blankId: string }

getSingleCodeLocations(schema): readonly SingleCodeLocation[]
setSingleCode(schemaDraft, location, code): void
```

- location 是题型私有类型，不建立跨题型统一 CodingSlot/CodingItem。
- setCode 修改的是已经创建好的 schema draft，不修改 normalize 的原始输入引用。

### 13.3 setCode 的使用场景

```text
批量自动生成：
  业务生成 a1/a2/... 值
  -> 调题型 getCodeLocations
  -> 逐项调用 setCode(draft, location, generatedCode)

批量导入：
  业务读取导入文件中的 code
  -> 根据题型位置调用 setCode

一键清空：
  遍历位置
  -> setCode(draft, location, '')

用户手工输入：
  Coding.vue 内部 input 双向绑定 schema draft 字段
  -> 不调用 core setCode
```

### 13.4 UI 草稿与事件

- 公共组件 API 仍不使用 v-model；v-model 只可用于 Coding.vue 内部原生/基础输入控件与本地 draft 字段。
- Coding 页面壳从输入 PaperSchema 创建一份 PaperSchemaDraft，题型 Coding.vue 直接编辑其中对应的 QuestionSchemaDraft。
- UI 在字段变化后发 change 通知；业务最终接收完整的新 PaperSchema 并保存为 paperCodeJson。
- Edit 同理，只是草稿粒度为单个 QuestionSchemaDraft。

### 13.5 D-105 中“关联 core schema”的含义

```text
Answer:
  依赖 core Paper/Question runtime
  通过 AnswerBinding 工作

Edit:
  依赖 wj-core 导出的 QuestionSchema 类型、normalize/default 工具
  不依赖 Question 实例

Coding:
  依赖 wj-core 导出的 PaperSchema/QuestionSchema 类型
  可使用 question/<type>/coding.ts 的批量赋值工具
  不依赖 Paper/Question runtime
```

“关联 core schema”表示共享规范数据契约和纯函数，不表示创建或持有 core class 实例。

当前结论状态：用户已确认。CorePaperDraft 独立概念取消，统一使用 PaperSchema；Edit/Coding 使用 UI 持有的 Schema Draft；core coding 仅在批量场景提供题型位置枚举/setCode 工具，普通输入不经过 core。

## 14. Edit 与 Coding 的草稿粒度和 UI 层级（已确认）

### 14.1 已澄清的差异

- Edit 只有单题概念：输入 `QuestionSchema`，创建一份 `QuestionSchemaDraft`，表单编辑后通过 `change` 输出新的 `QuestionSchema`。
- Coding 不只是题组件集合，而是有卷子、页、题三个层级：输入 `PaperSchema`，创建一份 `PaperSchemaDraft`，在页内分派各题型的 `Coding.vue`，最终通过 `change` 输出新的完整 `PaperSchema`。
- 两者仍然都不创建 wj-core 的 Answer runtime 实例；层级更完整不等于 Coding 需要 `Paper/Question` 作答实例。

### 14.2 Coding 容器放置方案

方案 A：wj-ui 提供 Coding 专用卷/页容器。推荐。

- `CodingPaper.vue` 负责整卷草稿所有权、页组织、题型分派和整卷变更汇总。
- `CodingPage.vue` 负责一页内的题目布局与题级 `change` 上冒。
- `questions/<type>/Coding.vue` 只负责该题型的展示和 code 输入位置。
- 这两个容器属于 Coding 工作面，不属于 D-090 中可选的通用 `PaperShell/PageShell`。
- 优点是多个宿主不会重复实现草稿创建、页题遍历、题型分派和变更汇总；缺点是 wj-ui 的 Coding 公共面会比单题组件更大。

方案 B：宿主负责卷/页，wj-ui 只提供题型 `Coding.vue`。

- wj-ui 表面最小，但每个宿主都要重复处理 `PaperSchemaDraft`、分页、题型分派和整卷 `change`。
- 更适合各宿主编码工作流差异非常大的情况；当前没有证据表明需要把这些基础层级全部外置。

方案 C：复用通用 `PaperShell/PageShell`，增加 `mode=coding`。

- 组件数量较少，但会把 Answer/Preview 的通用展示壳与 Coding 的可编辑草稿、编码输入和变更汇总耦合起来。
- 后续容易出现大量 mode 分支，也违背 Coding 与 Answer 不共享 presentation 的已确认边界，因此不推荐。

### 14.3 推荐目录草案

```text
wj-ui/src/
  coding/
    CodingPaper.vue       # Coding 工作面的公共入口，持有 PaperSchemaDraft
    CodingPage.vue        # 页级渲染与题级事件汇总
    createCodingDraft.ts  # 从 PaperSchema 创建 UI 可编辑副本
    index.ts
  questions/
    <type>/
      Edit.vue            # 单题 QuestionSchemaDraft
      Answer.vue          # Answer runtime/binding
      Coding.vue          # 接收所属 PaperSchemaDraft 中的题草稿
  shell/
    PaperShell.vue        # D-090 的可选通用壳，边界不变
    PageShell.vue
```

### 14.4 推荐的数据流

```text
Edit:
  QuestionSchema
    -> Edit.vue 创建 QuestionSchemaDraft
    -> 表单字段变化
    -> change(new QuestionSchema)

Coding:
  PaperSchema
    -> CodingPaper 创建一次 PaperSchemaDraft
    -> CodingPage 接收其中的 PageSchemaDraft
    -> <type>/Coding.vue 直接编辑其中的 QuestionSchemaDraft
    -> 题级 change 上冒到页级，再汇总到卷级
    -> CodingPaper change(new PaperSchema)
    -> 业务保存为 paperCodeJson
```

- `CodingPaper` 不保存、不请求接口、不产生具体 code 值，也不调用 AnswerMap、RuleEngine 或作答校验。
- 批量自动生成/导入/清空时，外部生成具体值，再通过各题型 core coding 工具写入同一份 `PaperSchemaDraft`。
- 页切换控件、一次渲染一页还是整卷等交互 API，留到 Coding 组件接口章节继续讨论；这里先确定数据粒度和所有权。

当前结论状态：用户已确认方案 A。wj-ui 提供 Coding 专用的卷、页容器；它们不属于可选通用 Shell，也不复用 Answer presentation。

## 15. 题型 Schema 的物理目录（讨论中）

### 15.1 对此前讨论的核对

- 前面确实出现过把单题 Schema 放进题型目录的草案：第 11.2 节曾写为 `wj-core/src/questions/single/schema.ts`、`coding.ts`。
- 该段是 Coding 边界尚未完全澄清时的候选目录，不是正式架构结论。
- 后续第 12.5 节只确认了 core 使用单数 `question/<type>/coding.ts`，没有同时确认 `schema.ts` 也迁入该目录。
- 正式架构 D-104 当前冻结的是：`core/schema/` 是数据结构唯一真源，题型 runtime 位于 `core/question/`；因此不能直接把第 11.2 节的早期目录当成最终结构。

### 15.2 可选方案

方案 A：所有题型 Schema 集中在少量大文件中。

```text
core/schema/question.ts
core/schema/option.ts
core/schema/answer.ts
```

- 符合 D-104，但 17 个题型会让 `question.ts` 持续膨胀，题型边界不清晰。

方案 B：保留 schema 领域，在其中按题型拆分。推荐。

```text
core/schema/
  paper.ts
  page.ts
  question/
    base.ts
    single.ts
    multiple.ts
    table.ts
    ...

core/question/
  single/
    coding.ts
  multiple/
    coding.ts
  ...
```

- 每个题型仍有独立 Schema 文件，查找和维护都按题型进行。
- adapter、Paper、Question runtime 都只依赖 `core/schema`，不需要为了拿数据类型而依赖题型 runtime。
- 保持 D-104 的“schema 是数据结构唯一真源”和既有依赖方向，不需要修改架构级决策。

方案 C：按题型做完整垂直切片。

```text
core/question/
  single/
    schema.ts
    runtime.ts
    coding.ts
  multiple/
    schema.ts
    runtime.ts
    coding.ts
```

- 题型相关内容物理聚合最好。
- 但 adapter、Paper 和规则层若要引用 Schema，就必须依赖 `core/question`，容易把纯数据契约与 runtime 绑定；同时需要正式修订 D-104。

当前结论状态：已确认此前确实存在“题型目录内放 schema.ts”的早期草案，但它没有成为正式结论。推荐方案 B，等待确认。

## 16. 各层级 Schema 与可选 Coding 能力（已否决）

### 16.1 用户补充的目录原则

- Schema 不只存在于题型层：Paper、Page、Question 都有自己的 Schema。
- 每个具体题型可以有独立 Schema，而不是把 17 个题型长期堆在一个 `core/schema/question.ts` 中。
- 因此第 15 节的“集中 schema 领域内按题型拆分”不是唯一选择；还需要比较 Schema 按领域层级就近放置的方案。

### 16.2 方案比较

方案 A：各层级就近放置 `schema.ts`，题型 `coding.ts` 按需创建。推荐。

```text
core/
  paper/
    schema.ts
    Paper.ts
  page/
    schema.ts
    Page.ts
  question/
    base/
      schema.ts
      BaseQuestion.ts
    single/
      schema.ts
      SingleQuestion.ts
      coding.ts          # 仅该题型确有批量编码能力时存在
    multiple/
      schema.ts
      MultipleQuestion.ts
      # 无特殊批量编码能力时没有 coding.ts
    ...
  schema/
    index.ts             # 只做稳定公共导出，不重复定义 Schema
```

- Schema 定义与所属领域层级相邻，Paper/Page/各题型的边界直观。
- `schema/index.ts` 只是导出门面，确保 adapter 和外部消费者可以从稳定入口导入纯 Schema；Schema 真源仍只有各层级的 `schema.ts`。
- 需要修订 D-104 的“Schema 物理集中”表述，但保留更重要的约束：Schema 是纯数据契约，不能依赖 runtime；runtime、adapter、UI 可以依赖 Schema。

方案 B：各层级都有 `schema.ts`，每个题型固定创建 `coding.ts`。

- 目录形状完全一致，但大量题型会出现空文件、占位导出或只有一行的包装函数。
- 文件存在不能代表真实能力，容易误导调用方，因此不推荐。

方案 C：各层级都有 `schema.ts`，core 完全不提供 `coding.ts`。

- 最简洁，手工编码场景没有损失，因为 `Coding.vue` 本来就直接编辑 Schema Draft。
- 但批量生成、导入、清空时，业务或 UI 必须了解每个题型内部 code 字段的嵌套位置，题型知识会泄漏到 core 之外。

### 16.3 coding.ts 的存在条件

`question/<type>/coding.ts` 不是固定题型文件，只在同时满足以下条件时创建：

1. 该题型支持批量生成、批量导入或批量清空 code；
2. code 位置不是调用方可通过统一顶层字段直接处理，必须由题型自身解释；
3. 已经有实际调用场景，不为未来可能性预建。

候选接口仍保持题型私有，不建立跨题型统一 CodingSlot：

```ts
export type SingleCodeLocation =
  | { kind: 'question' }
  | { kind: 'option'; optionId: string }

export function getSingleCodeLocations(
  schema: SingleQuestionSchema
): readonly SingleCodeLocation[]

export function setSingleCode(
  draft: SingleQuestionSchema,
  location: SingleCodeLocation,
  code: string
): void
```

手工输入的数据流不调用这些函数：

```text
Single/Coding.vue
  -> 直接编辑 SingleQuestionSchemaDraft 的 code 字段
  -> change
```

当前结论状态：本节把“各层级/题型有独立 Schema”错误推导成“Schema 与 runtime 就近放置”，与 D-104 的 Schema 统一管理冲突，已被用户指出并否决。以第 17 节修正为准。

## 17. Schema 统一管理的正确拆分方式（修正）

### 17.1 统一管理与独立 Schema 不冲突

- “统一管理”约束的是 Schema 的物理归属和依赖方向：所有纯数据契约都位于 `core/schema/`。
- “各层级都有 Schema”约束的是模型粒度：Paper、Page、Question 以及各具体题型分别有独立类型和文件。
- 因此不能把各层级的 `schema.ts` 分散到 `core/paper/`、`core/page/`、`core/question/<type>/`；应当在统一 Schema 目录内部继续按层级和题型拆分。

```text
core/
  schema/
    index.ts               # Schema 公共导出
    paper.ts               # PaperSchema
    page.ts                # PageSchema
    question/
      index.ts             # QuestionSchema 联合类型及导出
      base.ts              # BaseQuestionSchema
      single.ts            # SingleQuestionSchema
      multiple.ts          # MultipleQuestionSchema
      table.ts             # TableQuestionSchema
      ...
    answer.ts
    option.ts
    enums.ts

  paper/
    Paper.ts               # Answer runtime，依赖 core/schema
  page/
    Page.ts                # Answer runtime，依赖 core/schema
  question/
    single/
      SingleQuestion.ts    # Answer runtime，依赖 SingleQuestionSchema
      coding.ts            # 可选的批量编码纯函数
    multiple/
      MultipleQuestion.ts
      # 没有实际批量编码逻辑时不创建 coding.ts
```

### 17.2 依赖约束

```text
shared/types
    ↑
core/schema
    ↑
    ├── adapter
    ├── paper/page runtime
    ├── question runtime
    └── question/<type>/coding.ts
```

- `core/schema` 不依赖 Paper/Page/Question runtime。
- adapter、runtime、coding 题型函数都可以依赖 Schema。
- Schema 类型只有一份定义，不在 runtime 目录重复声明或二次导出同名结构。

### 17.3 coding.ts 仍是可选能力

- Schema 统一管理不要求 `coding.ts` 统一创建。
- `coding.ts` 不定义数据结构，只承载该题型确有需要的批量 code 位置枚举和赋值函数。
- 用户手工输入仍由 `Coding.vue` 直接编辑 Schema Draft，不调用 `coding.ts`。
- 某题型没有实际的批量生成、导入或清空逻辑时，不创建空 `coding.ts`。

当前结论状态：用户已确认 D-104 的 Schema 统一管理继续有效；各层级、各题型在 `core/schema/` 内具有独立 Schema 文件。题型 `coding.ts` 按实际批量能力创建，不预建空文件。

## 18. coding.ts 是否真实需要（已确认）

### 18.1 从现有功能反推

现有编码手册不只有手工输入：

- `codingManual.vue#setDefaultCode()` 会为整卷输入框依次生成默认 code。
- `codingManual.vue#clearCode()` 会清空整卷 code。
- Excel/表格导入通过 `questionUtil.js#replaceCode()` 按题型把外部 code 写回不同字段。
- 无导入匹配项时，`questionUtil.js#emptyCurCode()` 同样按题型清空不同字段。

现有 `replaceCode/emptyCurCode` 已经是一个大型题型 switch。不同题型实际涉及：

```text
question.code
optionList[].code
blankCodeList[].value
groupList[].code
groupList[].optionList[].code
groupList[].optionList[].codeList[].code
childQuestion.blankCodeList[].value
```

因此，“把外部 code 写到题型 Schema 的正确位置”是真实的题型知识，不是为未来预留的抽象。

### 18.2 三种放置方式

方案 A：拆成按需的题型 `coding.ts`。推荐，前提是保留批量生成/导入/清空。

- 把现有大 switch 拆回各题型，让每个题型只解释自己的字段位置。
- 内置生成时由 Core 的固定生成规则产生 code；题型函数负责把值写入自身 Schema 的正确位置。
- 外部已经生成的编码不逐位置回调，而是通过全量导入契约一次性提供，再由题型函数应用。
- 手工输入仍不经过该文件。
- 没有 code 字段或批量操作的题型不创建文件。

方案 B：把赋值函数写入 `core/schema/question/<type>.ts`。

- 文件更少，但会让纯数据契约同时承载 Coding 行为，破坏 Schema 统一管理所强调的数据层边界。
- 不推荐。

方案 C：保留一个 `core/coding` 中央 switch。

- 与现状 `questionUtil.js#replaceCode/emptyCurCode` 本质相同；新增题型需要持续修改中央分支。
- 与“每个题型负责自己的处理”相冲突，不推荐。

### 18.3 判断结论

```text
只保留手工输入
  -> 不需要 core coding.ts

保留批量默认生成 / 导入 / 清空
  -> 需要题型级位置解释
  -> 推荐按实际题型创建 question/<type>/coding.ts
```

`coding.ts` 不是因为 Coding UI 存在而存在，而是因为批量操作不能让外部业务了解各题型的内部字段结构。

当前结论状态：用户确认保留批量默认生成、全量导入和整卷清空能力，因此保留题型级 `coding.ts`。后续第 42 节修正了 code 来源：内置生成值由 Core 固定规则产生，外部生成值通过全量导入提供，用户手工输入由 Coding.vue 直接更新 Draft；不提供逐位置 provider。没有相关能力的题型不创建空文件。

## 19. Coding 批量操作的编排归属（已确认）

### 19.1 结论

- `CodingPaper` 持有当前 `PaperSchemaDraft`，并负责批量默认生成、导入和整卷清空的卷级编排。
- `generateCodes()` 直接调用 Core 内置生成规则；宿主不提供逐位置回调。
- `importCodes(input)` 接收外部一次性提供的全量编码数据；宿主不直接遍历或修改题型内部字段。
- 用户手工输入不经过批量命令，由题型 Coding.vue 直接更新当前 Schema Draft。
- `CodingPaper` 根据题型调用对应 `question/<type>/coding.ts`；题型函数只处理本题型位置，不保存、不请求接口。
- 批量操作完成后仍由 `CodingPaper` 发出新的完整 `PaperSchema`，业务通过统一 `change` 接收并决定保存。
- `CodingPaper` 自身不实现编号算法，只编排 wj-core 的内置生成能力；公共业务规则保持在 Core 唯一真源中。

```text
宿主调用 generateCodes()，或向 importCodes(input) 提供全量数据
  -> CodingPaper 在 PaperSchemaDraft 操作副本上编排
      -> single/coding.ts
      -> multiple/coding.ts
      -> table/coding.ts
      -> ...
  -> CodingPaper change(new PaperSchema)
  -> 业务保存 paperCodeJson
```

当前结论状态：用户确认由 `CodingPaper` 编排批量操作。后续第 42 节进一步确认：内置生成规则归 wj-core，宿主只直接调用；外部编码必须全量传入并直接应用；手工输入由用户在 Coding.vue 完成。

## 20. 批量操作的提交粒度（已确认）

方案 A：卷级原子提交。推荐。

- 从当前 `PaperSchemaDraft` 创建操作副本，在副本上完成整卷分派。
- 出现阻断错误时丢弃操作副本，当前编辑草稿保持不变。
- 成功后一次性替换当前草稿；显式命令直接返回引用隔离的完整 PaperSchema 快照，不发出 `change`。
- 内部异常直接抛出，不能留下不可解释的半完成状态。

方案 B：允许题级部分成功。

- 可保留已成功的题目，但失败后用户难以判断当前卷子处于哪个中间状态，撤销和重试也更复杂。

方案 C：每写入一个 code 就发一次 change。

- 实现直接，但会产生大量事件和多个瞬时不完整状态；整卷校验与宿主保存容易观察到中间结果。

当前结论状态：用户确认方案 A。批量操作使用卷级原子提交；内部异常不改变当前草稿。第 46 节进一步确认：`generateCodes()` / `clearCodes()` 成功后同步返回完整 PaperSchema 快照，不发出 `change`。

## 21. CodingPaper 批量命令的公共调用方式（已确认）

方案 A：通过组件 ref 调用显式命令方法。推荐。

    interface CodingPaperCommands {
      setPaper(paper: Readonly<PaperSchema>): void
      generateCodes(): PaperSchema
      clearCodes(): PaperSchema
      getPaperSchema(): PaperSchema
    }

- 一次性动作使用命令语义，不伪装成持续状态。
- Vue 2.6/2.7/3 的 Options API 组件实例都可通过 ref 暴露同一组 methods。
- 宿主负责加载、解析并归一化完整 PaperSchema，以及按钮、权限确认和文件选择 UI；CodingPaper 负责 Draft、题型分派和原子提交。
- CodingPaper 不接收 paper prop；宿主首次加载和后续换卷都显式调用 `setPaper()`。
- `generateCodes()` / `clearCodes()` 同步返回引用隔离的完整 PaperSchema 快照，不发出 `change`；用户手工输入仍通过 `change` 输出。

方案 B：通过带唯一 id 的 command prop 驱动。

- 宿主必须处理重复执行、prop 重放和异步竞态，不适合一次性命令。

方案 C：CodingPaper 内置固定工具栏并通过 callback props 获取外部数据。

- 会把宿主的权限、上传和布局差异固化进组件，后续需要大量配置。

当前结论状态：用户确认方案 A。CodingPaper 通过组件 ref 暴露同步的 `setPaper`、`generateCodes`、`clearCodes` 命令。第 42 节确认 `generateCodes()` 不接收逐位置 provider，第 45 节统一使用 `setPaper(PaperSchema)`，第 46 节确认生成和清空直接返回 PaperSchema、不发 `change`。

## 22. 批量命令结果与错误模型（讨论中）

方案 A：预期业务结果使用可判别联合，异常故障才 reject。推荐。

    type CodingBatchResult =
      | {
          ok: true
          appliedCount: number
          warnings: readonly CodingIssue[]
        }
      | {
          ok: false
          errors: readonly CodingIssue[]
          warnings: readonly CodingIssue[]
        }

- 导入未匹配、编码重复、必填 code 缺失等可预期问题返回 ok: false；由于卷级原子提交，不发 change。
- 只有 provider 抛错、未知题型处理器异常、内部不变量破坏等非预期故障才 reject Promise。
- 成功时先提交新草稿并发出一次 change，再 resolve ok: true 摘要。

方案 B：任何失败都 reject Promise。

- 调用形式常见，但会把正常业务校验与程序故障混在 try/catch 中，宿主难以统一展示。

方案 C：Promise 始终 resolve issues 数组，由宿主自行判断严重级别。

- 类型最少，但成功/失败语义不明确，容易在有 error 时误当成功继续保存。

### 22.1 CodingIssue 最小信息

    interface CodingIssue {
      code: string
      level: 'warning' | 'error'
      message: string
      questionId?: string
      path?: readonly (string | number)[]
    }

- code 用于宿主国际化、埋点或定制提示；message 提供默认可读文本。
- questionId/path 仅用于定位，不建立独立 CodingSlot 持久化模型。

当前结论状态：本节候选已被后续结论取代。第 23 节确认非法值保留，第 46 节进一步取消批量命令结果联合：生成和清空同步返回 PaperSchema，内部异常直接抛出。

## 23. 非法编码保留与校验展示（已确认）

### 23.1 新增需求

- 用户手工输入的非法编码必须保留在当前输入框中。
- 导入数据中的非法编码在结构可应用时，也必须进入 PaperSchemaDraft。
- 对应输入框显示错误态，且 UI 展示具体提示信息。
- 非法值是可编辑草稿的合法中间状态，不等于导入操作失败。

### 23.2 方案比较

方案 A：分离“操作是否应用”和“应用后是否合法”。推荐。

    type CodingBatchResult =
      | {
          status: 'applied'
          valid: boolean
          appliedCount: number
          issues: readonly CodingIssue[]
        }
      | {
          status: 'rejected'
          issues: readonly CodingIssue[]
        }

- status: applied 表示导入/生成/清空已经完整写入操作副本并提交，即使 valid 为 false。
- valid: false 的错误值保留在 PaperSchemaDraft，成功提交后仍发出一次 change。
- status: rejected 只表示文件无法解析、目标结构无法识别、provider 失败等导致整批无法可靠应用；此时保持原草稿。
- 卷级原子性继续成立：不存在只导入半张卷子的中间结果。

方案 B：非法原始值只保存在输入控件本地，不进入 Schema Draft。

- 会产生 UI value 与 Draft 双份真源；导入、翻页、重新渲染和整卷校验都容易丢失非法值，不推荐。

方案 C：校验失败即拒绝写入。

- 无法满足用户明确提出的“错误编码暂时保留在输入框中”，否决。

### 23.3 UI 校验状态

    PaperSchemaDraft          # 包含当前合法或非法 code 原值
    CodingValidationState     # UI 瞬时状态，不持久化
      issuesByQuestion
      issuesByPath

- CodingIssue 的 questionId + path 用于把问题定位到具体输入框；它不是 CodingSlot，也不进入 paperCodeJson。
- 题型 Coding.vue 根据对应 path 是否存在 error issue 设置输入框错误态，并渲染提示信息。
- 手工输入、导入和批量生成都走同一套校验结果映射，不能只在提交时弹统一提示。
- 用户修正字段后重新校验；对应 issue 消失，输入框恢复正常。
- 跨题重复等卷级规则由 CodingPaper 汇总后，再把 issue 分发到相关题型输入位置。

### 23.4 change 与保存边界

- change 表示草稿发生变化，不表示当前 Schema 已通过校验；因此非法中间值也会随 change 输出。
- CodingPaper 后续需提供 validate() 或等价命令，供宿主保存前判断 valid。
- CodingPaper 本身仍不保存；是否阻止提交由宿主保存流程依据校验结果决定。

### 23.5 已确认的展示层级

- CodingIssue.path 精确定位错误输入框；对应输入框显示红色错误态。
- CodingIssue.questionId 用于题级聚合；哪道题有错误，就在该题 Coding.vue 的底部显示提示。
- 没有错误的题目不显示提示，不在 Page 或 Paper 底部用一条统一消息代替题级提示。
- 错误值继续保留在 PaperSchemaDraft，输入框标红和题底提示都来自 UI 瞬时校验状态。

当前结论状态：用户确认非法手工输入保留在草稿中，具体输入框标红并在题底提示。原 `status: applied/rejected` 批量结果已由第 46 节取消；外部完整 PaperSchema 改由第 45 节的 `setPaper()` 全量替换。

## 24. 同一道题存在多个错误时的提示方式（已否决）

方案 A：显示该题全部不同错误，并按规则合并重复项。推荐。

- 每个错误输入框仍独立标红。
- 题底按规则展示错误列表；同一规则命中多个输入框时合并为一条，并附相关位置或编码值。
- 不会因只显示第一条而隐藏用户修复后才出现的后续问题，也避免逐输入框重复相同文案。

方案 B：题底只显示第一条错误。

- 界面最简，但用户可能反复修复、提交后才看到下一条，效率较低。

方案 C：题底只显示“本题编码有误”的通用文案。

- 无法解释错误原因，不满足精确反馈要求。

当前结论状态：用户更正为每道题始终只显示一条具体提示，不展示错误列表。以第 25 节为准。

## 25. 单题单提示与单题/全卷两级校验（已确认）

### 25.1 已明确的 UI 行为

- 每道题最多显示一条错误提示，无论题内有多少个编码输入框。
- 提示必须指出具体原因和相关编码值，例如“编码不允许重复，重复内容为 a13”。
- 当前提示关联的具体输入框标红；没有关联到该提示的输入框不因本题其他潜在错误提前标红。
- 用户修正当前错误后重新校验，再显示该题下一条应处理的错误。

### 25.2 两级校验

题型级校验：

- 由各题型解释自己的 code 字段位置和题内规则。
- 校验必填、格式、题内重复、题型特殊约束。
- 输出带 questionId、path、codeValue 的候选 CodingIssue。

全卷级校验：

- 汇总所有页、所有题型的编码，校验全局唯一性及跨题规则。
- 同一编码在多道题出现时，为每道受影响题生成可定位到具体输入框的候选 CodingIssue。
- 示例：Q1 与 Q8 都使用 a13，则两题相关输入框都可标红，两题底部都显示“编码不允许重复，重复内容为 a13”。

### 25.3 全局校验所需的临时投影

    interface CodeOccurrence {
      value: string
      questionId: string
      path: readonly (string | number)[]
      kind: string
    }

- 各题型 coding.ts 只负责从本题 Schema 临时枚举 CodeOccurrence。
- 卷级校验器只消费临时 occurrence 做跨题比较，不修改 code，不决定持久化格式。
- CodeOccurrence 不进入 PaperSchema、不保存到 paperCodeJson、不作为公共 Coding 数据模型；它只存在于一次 validate 调用内。

### 25.4 每题一条提示的选择方案

方案 A：按固定规则优先级选择本题主错误。推荐。

    1. 必填或格式错误
    2. 题内重复或题型特殊规则
    3. 全卷重复或其他跨题规则

- 先修复局部输入合法性，再处理依赖全卷数据的冲突，提示稳定且可测试。
- 每次校验可以发现多个候选 issue，但 UI 每题只选择最高优先级的一条及其 paths。

方案 B：按 Schema 遍历顺序显示第一条。

- 实现简单，但规则新增或字段顺序变化可能改变提示，业务优先级不明确。

方案 C：优先显示用户最后操作输入框的错误。

- 交互反馈直接，但导入没有稳定的“最后操作项”，手工输入与批量导入会表现不一致。

当前结论状态：本节“CodingPaper 只向题型下发一条主错误”的结论已被第 48 节修订。Coding.vue 必须收到该题全部 issues；具体展示方式由题型组件自行决定，不再由 CodingPaper 裁剪。

## 26. Coding 校验触发时机（已确认）

方案 A：题型即时校验 + 全卷短防抖 + 关键节点强制全量校验。推荐。

- 初始创建 PaperSchemaDraft 后立即全量校验一次，已有非法 code 直接显示。
- 手工输入时先更新 Draft 并发 change，再立即执行当前题型的必填、格式、题内重复和特殊规则校验。
- 全卷重复等跨题规则在 code 变化后使用 200ms trailing debounce 重算；新输入时先清理与该输入相关的旧全局提示，避免等待期间显示已过期错误。
- 批量生成、导入、清空在操作副本完成后立即全量校验，再原子提交 Draft 与校验状态。
- 宿主保存或显式调用 validate() 时，取消待执行 debounce，并立即执行完整校验后返回结果。
- 当前实现先采用清晰的整卷 O(n) 扫描；只有性能测试证明有问题时再引入增量索引。

方案 B：每次按键都同步执行整卷完整校验。

- 状态最及时，但大卷、复杂题型和连续输入时容易造成主线程卡顿。

方案 C：只在 blur、翻页或保存时校验。

- 性能开销小，但非法输入和全局重复提示滞后，不符合即时标红需求。

### 26.1 时序示意

    手工输入
      -> 写入 QuestionSchemaDraft
      -> emit change
      -> 立即题型校验
      -> 200ms 防抖全卷校验
      -> 更新该题主错误与输入框错误态

    批量导入
      -> 在操作副本写入全部值
      -> 立即完整校验
      -> 原子提交 Draft + ValidationState
      -> emit change
      -> resolve CodingBatchResult

当前结论状态：本节的题级即时校验 + 200ms 防抖整卷校验已被第 52 节修订。当前每次题型输入 change 后同步执行一次整卷 Core 校验，不使用 timer 或 debounce；setPaper 仍不自动校验。

## 27. 宿主获取校验状态与保存门禁（已确认）

方案 A：保存时显式调用 validate()，不新增持续校验事件。推荐。

    interface CodingPaperCommands {
      validate(): Promise<CodingValidationResult>
    }

    type CodingValidationResult = {
      valid: boolean
      issueCount: number
      firstInvalidQuestionId?: string
    }

- CodingPaper 内部校验状态直接驱动输入框标红和题底提示。
- 宿主保存按钮保持可点击；点击后调用 await codingPaperRef.validate()。
- valid 为 false 时不调用保存接口，CodingPaper 展示各题错误；valid 为 true 时宿主调用 getPaperSchema() 取得最终 PaperSchema。
- validate() 同步执行 Core 整卷校验；其 Promise 仅用于等待失败页面挂载和题级滚动定位，不存在待取消的 debounce。
- 不增加 validation-change 或 change 公共事件；宿主只在显式调用 validate() 时取得校验结果。

方案 B：持续发出 validation-change，宿主据此实时禁用保存按钮。

- 宿主可直接显示全局有效状态，但每次输入会多一类公共事件，还要处理 200ms 防抖期间的 validating/valid 状态。
- 禁用按钮也会让用户难以通过保存动作触发完整校验和定位错误。

方案 C：把 valid 放进每次 change 载荷。

- 全卷校验晚于即时 change，载荷中的 valid 会暂时过期；为修正它又必须在 Schema 未变化时重复发 change，语义混乱。

当前结论状态：用户确认方案 A。CodingPaper 内部展示校验状态；宿主保存时通过 ref 显式调用 validate()，无效时不请求保存接口；不增加持续 validation-change 事件。

## 28. 校验失败后的跨页定位（已确认）

方案 A：validate() 提供显式 reveal 选项，由 CodingPaper 定位。推荐。

    validate(options?: {
      reveal?: 'none' | 'first'
    }): Promise<CodingValidationResult>

- 默认 reveal: none，只执行校验并返回结果，不产生导航副作用。
- 保存流程调用 validate({ reveal: 'first' })。
- 校验失败时，CodingPaper 根据最高优先级和 Paper/Page/Question 顺序确定第一道错误题。
- 单页渲染模式先切换到目标页；整卷渲染模式直接定位。
- 页面渲染完成后滚动到目标题，并聚焦该题当前主错误关联的第一个输入框。
- 定位使用 CodingPaper/CodingPage 持有的组件引用，不要求宿主查询 DOM。

方案 B：validate() 失败时始终自动跳到第一道错误题。

- 保存场景方便，但初始检查、后台状态查询或批量操作后的内部校验也会意外改变当前页和焦点。

方案 C：validate() 只返回 questionId/pageId，由宿主负责跳页和聚焦。

- 看似解耦，但会把 CodingPaper 已经持有的分页状态、题型引用和输入路径映射泄漏给宿主。

当前结论状态：本节的 reveal 选项、默认不导航以及自动聚焦输入框均已被第 48～50 节修订。公开无参数 `validate()` 校验失败时默认切换到第一个出错页面并滚动到该页第一道错误题的组件根节点，但不自动聚焦题内输入框。

## 29. Coding 页面挂载策略（已确认）

### 29.1 现状

- 现有 codingManual.vue 使用 v-for + v-show，同时挂载所有 questionFrame，只隐藏非当前页。
- 这使全卷校验可以通过组件 ref 遍历，但也会一次创建全卷的富文本、公式、媒体和题型组件。

### 29.2 方案比较

方案 A：只挂载当前 CodingPage。推荐。

- PaperSchemaDraft 和 ValidationState 都由 CodingPaper 持有，页面组件卸载不会丢失编码值或错误状态。
- 当前页变化时按稳定 pageId/questionId 重新渲染；题型 Coding.vue 从 Draft 和对应 issue 恢复显示。
- 全卷批量操作与校验直接遍历 Schema，不依赖未挂载页面的组件 ref。
- validate 定位失败结果时先更新 currentPageId，等待页面渲染完成后再滚动到第一道错误题的组件根节点，不自动聚焦题内输入框。
- 显著减少大卷首次渲染和常驻 DOM 成本。

方案 B：保持所有页挂载，用 v-show 隐藏。

- 切页即时且保留组件本地状态，但与 Draft 单一真源设计重复；大卷会长期持有所有重型组件。

方案 C：整卷连续滚动，不做单页模式。

- 全局浏览方便，但改变现有编码工作流，长卷定位和渲染成本更高。

### 29.3 状态约束

- 题型 Coding.vue 不得把 code 真值或校验真值只存在组件本地 data；本地只允许焦点、展开等短生命周期 UI 状态。
- currentPageId 属于 CodingPaper UI 状态，不进入 PaperSchema，也不由 wj-core 管理。
- 页切换不发公共事件；宿主通过自己触发的分页命令返回值和 getCurrentPageId() 读取结果。

当前结论状态：用户确认方案 A。CodingPaper 只挂载当前 CodingPage；Draft 和 ValidationState 保存在卷级，页切换不会丢失数据或错误状态。

## 30. Coding 当前页状态与分页 API（已确认）

方案 A：CodingPaper 内部持有非受控 currentPageId，并暴露命令。推荐。

    methods:
      getCurrentPageId(): string | undefined
      goToPage(pageId: string): boolean
      previousPage(): boolean
      nextPage(): boolean

- 不提供 initialPageId；每次 setPaper() 都初始化为新卷第一页。
- 后续 currentPageId 由 CodingPaper 内部维护，不要求宿主回写 prop。
- validate 的失败定位、上一页/下一页和宿主命令共用 goToPage。
- 页面变化不发 change 或 interaction，也不写入 PaperSchema。

方案 B：使用受控 currentPageId prop + page-change 请求。

- 宿主拥有状态，但 CodingPaper 在错误定位时必须先请求宿主更新，再等待 prop 回传和页面渲染；容易出现竞态。
- 也会形成与 v-model 类似的双向同步协议，不符合当前简化公共 API 的方向。

方案 C：分页完全由宿主管理，CodingPaper 只接收当前 PageSchema。

- 会把整卷 Draft、全局校验和跨页定位拆散，违背 CodingPaper 已确认的卷级所有权。

### 30.1 分页控件

- CodingPaper 不渲染默认上一页/下一页控件，也不提供 navigation slot。
- 宿主负责分页按钮的位置、样式和权限，并通过公开 ref 命令发起翻页。
- currentPageId、实际页面切换和可选校验门禁仍由 CodingPaper 持有。

当前结论状态：第 51 节进一步收敛方案 A。CodingPaper 内部持有非受控 currentPageId，只暴露分页命令和 getter；不提供 initialPageId、分页控件、navigation slot 或分页公共事件。

## 31. 页面错误是否阻断翻页（原推荐需修正）

### 31.1 现状

- 现有 codingManual.vue 在 nextPage() 中调用当前页 checkComplete()，校验失败会阻止进入下一页。
- 新设计已确认非法手工输入和非法导入值可以作为 Draft 中间状态保留，并支持跨页全局校验。

### 31.2 方案比较

方案 A：错误不阻断翻页，只阻断最终保存。推荐。

- previousPage、nextPage、goToPage 都只负责导航。
- 离开当前页前可立即刷新该页题型校验，但 valid: false 不取消导航。
- 各页错误状态保存在 CodingPaper ValidationState 中，返回该页时继续标红和显示题底提示。
- 保存时调用无参数 validate() 执行强制门禁，并定位第一道错误题。
- 允许用户先浏览全卷、处理跨页重复，也能查看批量导入在各页产生的问题。

方案 B：保持现状，当前页有错误时禁止下一页。

- 可强制逐页完成，但非法导入可能让用户被困在某页；全局重复也可能需要先查看其他页才能判断和修复。

方案 C：通过 prop 配置是否阻断翻页。

- 可兼容两种流程，但当前没有多套业务规则的明确需求，会增加分页状态分支和测试矩阵。

当前结论状态：用户指出“非法值可导入”与“跨页/保存触发校验”属于不同场景，并不冲突；本节以二者冲突为前提的推荐理由不成立，等待第 32 节进一步澄清门禁结果。

## 32. 数据接收与工作流校验分离（已确认）

### 32.1 已确认的分层

    批量导入
      -> 结构可应用即完整写入 PaperSchemaDraft
      -> 即使 code 非法也不回滚
      -> 更新输入框错误态和题底提示

    请求跨页
      -> 触发校验
      -> 根据校验结果决定是否切页

    请求保存
      -> 触发完整校验
      -> valid: false 时不保存

- “允许错误值进入 Draft”是数据接收规则。
- “跨页或保存前必须校验”是工作流门禁规则。
- 两者相互独立，不应使用同一个 applied/valid 状态决定。

### 32.2 跨页失败后的两种语义

方案 A：校验失败则阻止切页。

- 用户停留在当前页，相关输入框标红并显示本题提示；修正后才能离开。
- 与现有 nextPage() 的行为接近。

方案 B：触发校验并显示错误，但仍允许切页。

- 保留自由浏览能力，但跨页校验只起提示作用，不构成门禁。

### 32.3 已确认的跨页参数

    props:
      blockPageChangeOnError?: boolean  # default true

- 所有跨页请求都先触发校验并更新输入框错误态和题底提示。
- blockPageChangeOnError 为 true 时，当前页校验失败则阻止切页；这是默认行为。
- blockPageChangeOnError 为 false 时，错误仍保留提示，但允许自由切页。
- 参数只控制工作流门禁，不改变非法值已进入 PaperSchemaDraft 的事实。
- 切页成功或被阻止都不发公共事件，结果由分页命令的 boolean 返回值表达。

当前结论状态：第 51 节将反向命名收敛为 blockPageChangeOnError，默认 true；宿主可以关闭门禁获得自由翻页权利。

## 33. 跨页时的校验范围与门禁范围（已确认）

方案 A：重算全卷规则，但只以当前页错误作为跨页门禁。推荐。

- 启用 blockPageChangeOnError 时，请求切页立即执行同步整卷校验，保证跨页重复等全局规则是最新的。
- 从完整结果中筛选当前 pageId 下的问题；当前页有错误且 blockPageChangeOnError 为 true 时阻止切页。
- 其他页存在错误、当前页无错误时允许切页，避免用户因不可见页面的问题被困在正确页面。
- 保存仍以整卷 valid 为门禁。

### 33.1 已确认的重复校验范围

- “只以当前页错误作为门禁”不等于“只拿当前页数据校验”。
- 每次跨页都收集整卷所有页面、所有题型的 code 做全局比较。
- 当前页内部出现重复：当前页相关题目报错，默认阻止跨页。
- 当前页某个 code 是按稳定遍历顺序出现的后续重复值：当前页相关题目报错，默认阻止跨页。
- 首次通过自身规则的编码是合法占用位置，不因后续出现相同编码而反向报错；完整规则见第 53 节。

方案 B：跨页只做当前页题型级校验，不重算全局规则。

- 性能开销较小，但当前页与其他页重复时可能被错误地判为可离开，直到保存才发现。

方案 C：重算全卷，任意页面有错误都阻止当前切页。

- 全局最严格，但用户可能在一个正确页面被其他不可见页面的错误阻挡，无法正常导航到目标页修复。

### 33.2 已确认的门禁真值表

| 场景 | 当前页是否有错 | 其他页是否有错 | 默认是否允许跨页 | 是否自动跳到其他错误页 |
|---|---:|---:|---:|---:|
| 当前页和整卷均正确 | 否 | 否 | 是 | 否 |
| 错误只在其他页，与当前页无关 | 否 | 是 | 是 | 否 |
| 当前页题内错误 | 是 | 任意 | 否 | 否 |
| 当前页 code 与其他页重复 | 是 | 是 | 否 | 否 |
| blockPageChangeOnError = false | 任意 | 任意 | 是 | 否 |
| 点击保存且整卷有错 | 任意 | 是 | 不保存 | 是，跳第一道错误题 |

- 上一页、下一页和 goToPage 使用同一套当前页门禁。
- 普通跨页永远不会因为其他页的独立错误自动跳页。
- 只有保存时的整卷 validate() 会导航到错误页面。

当前结论状态：用户确认方案 A。跨页时执行整卷规则校验，但门禁只看当前页是否命中错误；当前页无错就允许离开，其他页错误与普通分页无关。保存时才以整卷错误为门禁并跳转到第一道错误题。

## 34. Coding 校验规则的 core/UI 归属（已确认）

方案 A：wj-core 提供纯校验函数，wj-ui 负责状态与展示。推荐。

- question/<type>/coding.ts 负责该题型 code 位置枚举、题内规则和题型特殊规则。
- core 的卷级纯函数汇总各题型临时 occurrence，执行整卷重复和跨题规则。
- wj-ui CodingPaper 负责触发时机、同步整卷校验、分页门禁和 ValidationState。
- 题型 Coding.vue 接收本题全部 issues，自行决定字段标记和文案展示。
- core 不依赖 Vue、DOM，也不持有 UI 校验状态。

方案 B：所有校验都写在 wj-ui。

- 实现路径直接，但相同题型规则会进入 Vue 组件，难以被导入、脚本校验或其他宿主复用。

方案 C：core 只返回 code，具体规则全部由宿主注入。

- 扩展性最高，但三个宿主容易产生不同的重复规则、优先级和提示结果，核心业务契约不稳定。

当前结论状态：用户确认方案 A。wj-core 提供无状态、无 UI 依赖的纯校验能力；wj-ui 负责校验触发时机、ValidationState、错误优先级呈现、输入框标红、分页门禁和保存时定位。卷级校验纯函数的具体目录与调用边界在下一节继续讨论。

## 35. Core Coding 校验目录与分派方式（讨论中）

### 35.1 既有约束

- D-104 继续有效：Paper、Page 和各题型 Schema 统一位于 `core/schema/`，不放入题型 runtime 目录。
- `question/<type>/coding.ts` 已确认保留，但只承载该题型实际存在的编码能力，不为无编码能力的题型预建空文件。
- code 仍保存在各题型 Schema 原字段中；全局校验使用的 occurrence 只是单次调用内的临时投影。
- 不建立统一 CodingSlot、CodingItem、CodingSession 或可持久化的统一 code 模型。

### 35.2 方案 A：题型具名函数 + Core 显式分派。推荐

```text
wj-core/src/
  schema/
    paper.ts
    page.ts
    question/
      single-choice.ts
      multiple-choice.ts
      ...
  question/
    single-choice/
      coding.ts
    multiple-choice/
      coding.ts
    ...
  coding/
    contract.ts
    validate-question-codes.ts
    validate-paper-codes.ts
    internal/
      dispatch-question-coding.ts
      code-occurrence.ts
```

- 每个题型的 `coding.ts` 导出具名纯函数，例如位置枚举、按位置赋值、清空、题内校验和临时 occurrence 枚举；各题型的位置参数仍是私有类型。
- `coding/internal/dispatch-question-coding.ts` 使用显式 `switch(question.type)` 调用题型具名函数，不建立通用 mapper、handler 对象或运行时插件注册表。
- `validateQuestionCodes(question)` 是题级公共入口；`validatePaperCodes(paper)` 遍历页题、复用题级结果，再执行整卷重复和跨题规则。
- `CodingPaper` 只调用 Core 的公共校验入口，不直接组合各题型校验器；UI 仍负责 ValidationState 和显示策略。
- 批量生成、导入和清空继续由 `CodingPaper` 编排，并按题型调用具体位置/赋值函数，不并入校验分派抽象。

优点：符合已经确认的最小工具边界，调用路径明确，新增题型时编译器能够提示补充分支，也不会重新引入统一 code 模型。缺点：新增题型时需要显式修改分派文件。

### 35.3 方案 B：静态 CodingCapability 注册表

- 每个题型组合成统一 `CodingCapability` 对象，由 `question.type` 注册和查找。
- 新题型接入集中，但需要定义统一 handler 接口；不同题型的私有 location 类型会被迫进入泛型、联合类型或类型断言。
- 该方案容易重新出现此前讨论过的“一个题型组合多个 mapper”式抽象，当前收益不足。

### 35.4 方案 C：Core 只导出题型函数，由 wj-ui 自行分派

- Core 不提供 `validateQuestionCodes` 和 `validatePaperCodes`，`CodingPaper` 自行遍历并调用题型函数。
- 实现最少，但 UI 必须知道所有题型校验细节；脚本校验和未来其他宿主还会重复同一套分派与全局规则。
- 与已确认的“Core 提供纯校验能力”边界不完全匹配。

### 35.5 用户修正

- 不要求题型 `coding.ts` 定义私有 location 类型，也不规定必须提供位置枚举、逐位置赋值、清空、题内校验和 occurrence 枚举这一组函数。
- 每个题型已经知道自身完整 Schema 结构，可以在题型实现中直接读取和写入对应 code 字段；题型需要什么函数由该题型的实际需求决定。
- 普通手工输入仍由题型 `Coding.vue` 直接更新自身 Schema Draft，不经过 Core 的位置工具。
- 架构层只固定 Core 提供 `validateQuestionCodes()` / `validatePaperCodes()` 纯函数公共入口；题型内部怎样遍历字段、怎样复用逻辑属于实现细节，不形成跨题型协议。

因此修正后的方案 A 只保留“Core 公共校验入口 + 显式题型分派”，删除对 `coding.ts` 内部函数形态和中间投影的规定。

当前结论状态：用户已否决方案 A 中对题型 `coding.ts` 的 location、固定函数集合和 occurrence 枚举约束；修正后的方案 A 等待确认。下一项再定义 CodingIssue 的错误码、定位路径、参数和文案边界。

## 36. 各题型 coding.ts 的导出方法命名（已确认）

### 36.1 方案 A：相同语义使用相同名称，但不强制完整接口。推荐

```ts
// question/single-choice/coding.ts
export function validate(question: SingleChoiceSchema) {}
export function clear(question: SingleChoiceSchema) {}

// question/matrix/coding.ts
export function validate(question: MatrixSchema) {}
export function clear(question: MatrixSchema) {}
export function importCodes(question: MatrixSchema, rows: MatrixCodeRow[]) {}
```

- `validate`、`clear`、`importCodes` 等名称只在语义真正相同时复用。
- 不要求所有题型导出相同的方法集合；没有相关能力就不导出空方法。
- 参数可以使用各题型自己的 Schema 和输入类型，不为了同名而统一成宽泛参数。
- 分派方使用模块命名空间消除同名冲突：

```ts
import * as singleChoiceCoding from '../question/single-choice/coding'
import * as matrixCoding from '../question/matrix/coding'

singleChoiceCoding.validate(question)
matrixCoding.validate(question)
```

这是一项命名约定，不是 `CodingCapability` 接口，也不要求把模块组装成 handler 对象。

### 36.2 方案 B：所有函数带题型前缀

```ts
validateSingleChoiceCodes(question)
validateMatrixCodes(question)
```

- 扁平 barrel 导出时不会重名，但函数位于题型目录后仍重复题型信息，调用和重命名较冗长。

### 36.3 方案 C：强制所有题型实现完全一致的接口

```ts
interface CodingCapability<TSchema> {
  validate(schema: TSchema): CodingIssue[]
  clear(schema: TSchema): void
  importCodes(schema: TSchema, input: unknown): void
}
```

- 便于统一注册，但会迫使不支持某项能力的题型提供空实现或 optional 方法，并重新引入已否决的通用 capability 抽象。

当前结论状态：用户确认方案 A。各题型 `coding.ts` 对相同语义使用相同方法名，但按实际能力导出，不要求完整统一接口；参数保持题型具体类型，不创建 `CodingCapability` handler 对象。

## 37. 全局校验如何取得各题型编码（已确认）

全卷重复校验必须在一次算法执行期间知道“编码值出现在哪些题和输入字段”，但这不代表需要建立可导出或可持久化的 occurrence 数据模型。

### 37.1 方案 A：题型 validate 直接写入内部校验上下文。推荐

- 每个题型的 `validate(question, context)` 直接读取自身 Schema 字段，发现局部错误时直接报告 issue，遇到需要参与全局规则的 code 时直接交给 context。
- context 只在一次 `validatePaperCodes()` 调用内维护重复值索引，结束后销毁；不导出 `CodeOccurrence`，也不要求题型先返回一份编码列表。
- `validateQuestionCodes()` 使用题级 context，只运行题内规则；`validatePaperCodes()` 使用卷级 context，在题内规则之后完成全局规则。
- 这会约定 `validate` 的第二个参数，但不会约定题型的字段位置、遍历方法或其他 coding 方法。

### 37.2 方案 B：题型 validate 返回 issue 和 codes 两份结果

- 卷级校验器再汇总 codes 执行重复检查。
- 数据流直观，但实质上重新建立了已被否决的 occurrence 枚举契约。

### 37.3 方案 C：卷级校验器直接读取所有题型字段

- 不需要 context，但 `validatePaperCodes()` 必须了解 17 个题型的 code 字段结构。
- 题型结构知识会同时存在于题型实现和卷级校验器，新增或修改字段容易漏改。

当前结论状态：用户确认方案 A。各题型 `validate(question, context)` 直接读取自身 Schema；context 仅在单次校验中收集局部 issue 并维护全局重复索引，不导出 occurrence 类型或编码列表，也不进入 Schema 和保存数据。

## 38. CodingIssue 结构与提示文案归属（已确认）

错误对象需要同时支持具体输入框标红、每题只显示一条主错误、跨页定位和直接展示包含错误编码的提示。

### 38.1 方案 A：Core 返回最小结构化定位信息和最终 message。已采纳

```ts
interface CodingIssue {
  rule: CodingRule
  pageId?: string
  questionId: string
  paths: readonly CodingIssuePath[]
  message: string
}

type CodingIssuePath = readonly (string | number)[]
```

- `rule` 用于稳定分类和固定优先级选择，避免根据文案判断错误类型。
- `pageId` 在整卷校验结果中必须提供；题级独立校验不具备页面上下文时可以省略。
- `questionId` 标识 issue 所属题目，并与 `pageId` 一起支持整卷结果分组和跨页定位。
- `paths` 是相对当前 QuestionSchema 的瞬时字段路径，由 Coding.vue 用于关联并标记题内错误字段；它不是 CodingLocation，也不保存。CodingPaper 的题级滚动只使用 `questionId` 和组件根节点，不解析 `paths`。
- `message` 由 Core 直接生成，包含当前规则所需的动态内容；UI 和脚本调用方可以直接展示或输出。
- 不提供 `scope`。当前消费者不需要独立的 scope 字段，规则作用域可由稳定的 `rule` 判断；删除重复信息也避免 `scope` 与 `rule` 不一致。
- 不提供 `params`。当前没有国际化或宿主自定义文案需求，不提前引入 formatter 契约。
- 同一条题内重复错误可以包含多个 paths，但题底仍只展示这一个 issue 的 message。
- 全卷重复按稳定顺序采用“首次合法占用、后续位置报错”；只有后续重复位置生成 issue，其 paths 只包含当前题内需要标记的字段，并通过 duplicateOf 指向首次合法位置。

示例：Q1 与 Q8 都出现 a13，且 Q1 先通过自身规则时，Q1 不产生重复错误，Q8 的 issue 为：

```ts
{
  rule: 'duplicate-code',
  pageId: 'p2',
  questionId: 'q8',
  paths: [['options', 2, 'code']],
  message: '编码 a13 与第 1 题的编码重复',
  duplicateOf: {
    pageId: 'p1',
    questionId: 'q1',
    path: ['options', 2, 'code']
  }
}
```

### 38.2 方案 B：Core 只返回 rule、params 和 paths，由 wj-ui 生成 message

- Core 更接近纯语义层，也便于未来国际化。
- 但当前没有国际化需求；UI、脚本校验和其他调用方都要依赖额外 formatter 才能得到可展示结果，增加一层当前不需要的契约。

### 38.3 方案 C：Core 只返回 message 和单个 path

- 结构最少，但无法稳定排序不同规则，也无法用一条题级提示同时标记多个错误输入框。
- 后续修改文案会影响程序判断和测试，不推荐。

当前结论状态：用户确认方案 A 的精简版。Core 返回最终 `message`，基础字段为 `rule`、`pageId?`、`questionId`、`paths`、`message`；删除 `scope`，当前不增加 `params`。第 53 节为重复错误增加由 `rule` 判别且必填的单个 `duplicateOf`，不增加 `conflicts`。

## 39. CodingIssue 的消费者与 UI 更新链路（已确认）

`CodingIssue` 是 Core 校验函数返回给 wj-ui `CodingPaper` 的瞬时结果，主要消费者是 `CodingPaper`；它不进入 Schema、不保存，也不通过持续事件推给宿主。宿主只在显式调用 `validate()` 时取得最终校验结果。

### 39.1 Paper 校验流程

```ts
function validatePaperCodes(paper: PaperSchema): CodingValidationResult {
  const context = createPaperValidationContext()
  for (const page of paper.pages) {
    for (const question of page.questions) {
      dispatchByQuestionType(question, coding => coding.validate(question, context))
    }
  }
  return context.finish()
}
```

- 分派层把当前 pageId、questionId 写入 context，题型 `coding.ts` 不需要了解 Paper/Page 容器。
- 每个题型的 `validate` 直接读取自己知道的 Schema 字段，报告局部错误并把参加全局规则的 code 交给 context。
- `context.finish()` 完成全卷重复等规则，生成按页题可定位的 issues。

### 39.2 CodingPaper 到 Coding.vue 的更新流程

```text
Coding.vue 输入 change
  -> CodingPaper 更新 PaperSchemaDraft
  -> 调用 Core 题级/卷级校验
  -> CodingPaper 替换 validationByPageQuestion
  -> CodingPage 给当前页每题传入该题完整 issues prop
  -> Coding.vue 自行决定如何使用全部 issues 进行标红和提示展示
```

- `Coding.vue` 不需要接收额外“通知事件”；`CodingPaper` 更新响应式状态后，Vue 通过 prop 自动重渲染。
- 为兼容 Vue 2，不在响应式状态中依赖 `Map`，使用按 pageId/questionId 分层的普通对象，并在每次校验后整体替换引用。
- `CodingPaper` 只按 `pageId + questionId` 对完整 issues 分组，不选择或删除主错误；每个 Coding.vue 收到自己题目的全部 issues。
- 具体展示全部、合并或选择某条提示，以及哪些 paths 同时标红，属于 Coding.vue 内部展示策略，不改变数据契约。
- 未挂载页面的 issue 仍保存在 `CodingPaper`，切页挂载对应 `CodingPage` 后自然下传。

### 39.3 不同触发场景

- 手工输入：Coding.vue 与 CodingPage 通过包内 change 逐层提交新 QuestionSchema/PageSchema；CodingPaper 更新 Draft 后同步执行整卷校验并整体替换 issues。
- 跨页：启用 blockPageChangeOnError 时同步执行整卷校验，只用当前页 issue 决定是否允许离开；关闭门禁时允许宿主自由翻页。
- 保存：宿主通过 ref 调用公开 `validate()`，CodingPaper 立即整卷校验，并在无效时默认切换到第一个出错页面。

当前结论状态：Core 返回完整校验结果，CodingPaper 按页题保存响应式 issues 数组，当前页 Coding.vue 通过 issues prop 自动更新；第 48 节确认不再下发 primaryIssue，题型组件收到本题全部错误信息。

## 40. 整卷校验返回值与题级映射（已确认）

### 40.1 方案 A：Core 返回结果对象和扁平候选 issue 列表。推荐

```ts
interface CodingValidationResult {
  valid: boolean
  issues: readonly CodingIssue[]
}
```

- `validatePaperCodes()` 返回整卷发现的所有候选 issue，不在 Core 中裁剪成每题一条。
- 一道题可以同时拥有格式、题内重复、全卷重复等多条 issue。
- 一条 issue 只属于一道题，但可以通过多个 paths 标记该题内多个输入框。
- 全卷重复时首次合法位置不报错，每个后续重复位置分别生成 issue，并以 duplicateOf 指向首次合法位置。

`CodingPaper` 收到结果后只做页题分组：

```ts
function buildIssuesByPageQuestion(result: CodingValidationResult) {
  return replaceAsPlainReactiveObject(
    groupByPageAndQuestion(result.issues)
  )
}
```

因此不是把列表与题目按数组下标一一对应，而是用 `pageId + questionId` 分组；每组完整 issues 数组传给对应 Coding.vue，不在 CodingPaper 中裁剪。

### 40.2 方案 B：Core 直接返回 issuesByQuestion

- UI 使用方便，但 Core 返回结构会绑定 `CodingPaper` 的状态组织方式。
- 脚本校验、导入校验等非 UI 调用方通常更适合遍历扁平列表。

### 40.3 方案 C：Core 每题只返回一条主 issue

- 返回最少，但会把 UI 优先级选择放入 Core，并丢失同题的其他候选错误。
- 当前错误修复后必须重新校验才能知道是否存在下一错误，也不利于完整校验报告。

当前结论状态：用户确认 Core 返回 `CodingValidationResult { valid, issues }` 和完整扁平候选 issue 列表；第 48 节进一步确认 CodingPaper 只按 `pageId + questionId` 分组，并把每题全部 issues 传给 Coding.vue，不再选择 primaryIssue。

## 41. 2026-07-28 会话停靠记录

- 用户确认第 39、40 节的数据流和返回结构。
- 第 38 节 `CodingIssue` 字段仍是候选，尚未确认；下一次会话从“Core 是否直接返回最终 message，以及候选字段是否为最小集合”继续。
- 当前讨论记录保持进行中，不归档；正式详细设计尚未生成。
- 当时曾建立独立新会话交接文档；其有效内容已于 2026-07-30 合并到本文 §0，重复文件随后移除。
- 本段只保留当时的停靠历史；后续会话直接先读本文 §0，再按需追溯原问题章节。

当前结论状态：会话主动停靠，设计未完成；按议题包统计约剩 12 项。

## 42. 编码值的三种来源（已确认）

编码值只允许来自以下三条明确路径：

1. 内置生成：宿主直接调用 `CodingPaper.generateCodes()`；wj-core 使用一套明确、受测试保护的生成规则产生并写入整卷编码。
2. 外部全量：宿主取得完整、已归一化的 PaperSchema 后调用 `CodingPaper.setPaper(paper)`；新 Schema 作为权威数据全量替换当前 Draft，不做字段合并。
3. 用户手工输入：题型 `Coding.vue` 发出包内 change，由 CodingPage 逐层提交完整的新 QuestionSchema/PageSchema；只有 CodingPaper 持有整卷 Draft，并在接收变化后同步执行整卷校验。

不提供 `provideCode(context)` 一类通用 provider。该方案只能支持基于有限上下文的格式变化；若持续增加位置、层级和题型字段信息，会重新形成已否决的公共 CodingSlot/Location 模型，并把公共业务规则推回各宿主。

内置生成规则属于 wj-core 的公共业务能力，CodingPaper 只负责命令入口、Draft 副本、题型分派、校验和原子提交。外部系统拥有完整数据时，应先形成规范 PaperSchema，再通过 `setPaper()` 全量替换。

当前结论状态：用户确认三种来源边界；第 45 节进一步确认外部全量不是编码字段导入，而是通过 `setPaper(PaperSchema)` 替换完整 Draft。

## 43. Core 内置编码生成规则（已确认）

### 43.1 方案 A：保持现有 a1...aN 语义，改为确定性的 Schema 遍历。已采纳

- `generateCodes()` 使用 wj-core 内置的唯一正式规则，为整卷可编码位置依次生成 `a1`、`a2`、`a3`，从 1 开始连续编号。
- 遍历顺序以 PaperSchema 为准：按 `pages` 数组顺序、题目深度优先顺序处理。
- 每种题型内部有哪些可编码字段以及字段顺序，由该题型 `question/<type>/coding.ts` 明确定义并通过测试冻结。
- 生成过程不读取 DOM，不查询 `.codeInput`，不依赖页面是否挂载、Vue 渲染顺序或定时器。
- 当前不预建多策略枚举，不开放 prefix/start 配置，也不提供宿主 provider；出现新的正式公共规则时，再在 wj-core 中增加明确契约和测试。
- `CodingPaper` 在 PaperSchemaDraft 操作副本上编排生成，全部完成后仍按已确认的卷级原子提交规则替换 Draft 并发出一次 `change`。

### 43.2 未在本节决定

- `generateCodes()` 遇到已有非空编码时的行为已由第 44 节确认。
- 外部全量输入结构已由第 45 节确认；命令结果契约继续待定。

当前结论状态：用户确认方案 A。Core 内置生成规则固定为按稳定 Schema 顺序生成整卷 `a1...aN`；下一次会话从“如何处理已有编码”继续。

## 44. generateCodes 对已有编码的处理（已确认）

### 44.1 方案 A：整卷覆盖并原子提交。已采纳

- `generateCodes()` 的固定语义是重新生成整卷编码，不提供 fill、force 或其他模式参数。
- CodingPaper 从当前 PaperSchemaDraft 创建操作副本；Core 按第 43 节的稳定顺序生成完整 `a1...aN`，覆盖操作副本中所有已有编码，包括手工输入、外部导入和此前生成的值。
- 生成只修改各题型 Schema 中已经定义的 code 字段，不修改题干、选项、规则或其他业务数据。
- 全部生成成功后一次性替换当前 Draft，并同步返回引用隔离的完整 PaperSchema 快照；不发出 `change`。
- 任何内部错误或不变量失败都丢弃操作副本，原 Draft 保持不变，不产生中间清空状态。
- CodingPaper 不内置确认弹窗。宿主若检测到已有编码，应在调用 `generateCodes()` 前完成权限判断和覆盖确认。
- 不返回生成数量或覆盖数量摘要；宿主直接取得最终 PaperSchema。

### 44.2 被否决方案

- 只填空值：会把 Core 生成序列与既有值混合，可能产生重复、断号和依赖历史状态的结果，不符合整卷重新生成语义。
- 已有值时拒绝：要求先执行 `clearCodes()` 再生成，产生两次 Draft 变更和一个中间空状态，削弱卷级原子性。

当前结论状态：用户确认方案 A。`generateCodes()` 覆盖整卷已有编码，在操作副本上完成，成功后一次原子提交；下一项进入外部全量编码输入的规范结构。

## 45. PaperSchema 首次初始化与后续替换（已确认）

### 45.1 统一使用 setPaper。已采纳

```ts
interface CodingPaperCommands {
  setPaper(paper: Readonly<PaperSchema>): void
  generateCodes(): PaperSchema
  clearCodes(): PaperSchema
  getPaperSchema(): PaperSchema
}
```

- CodingPaper 不接收 paper 或 initialPaper prop，避免 prop 与内部可编辑 Draft 形成两个写入入口。
- 宿主首次取得完整、已归一化的 PaperSchema 后调用 `setPaper()`；后续切换不同试卷或同一试卷的新版本仍调用同一方法。
- 每次调用都以传入 Schema 为新的权威数据：深拷贝后全量替换内部 Draft，不比较或合并任何字段，也不保留旧 Draft 的编码或其他内容。
- 首次 `setPaper()` 前组件处于 `empty` 状态，不挂载 CodingPage。
- 每次 `setPaper()` 都初始化一个新卷面会话，即使传入的是同一试卷的新版本；成功后清空旧 ValidationState、展示新卷第一页，但不执行编码校验，也不发出公共事件。
- 其他依赖试卷的命令在 empty 状态调用属于开发期错误，直接抛出异常，不建立 `paper-not-initialized` 业务结果。
- 不提供 initialPageId；未来出现明确的非第一页初始化需求时再扩展。

### 45.2 被否决方案

- `initialPaper` prop + `replacePaper()`：同一份 PaperSchema 使用两种写入形式，prop 可能仍保留旧对象而内部 Draft 已替换，契约容易误解。
- 只使用受控 paper prop：会与内部可编辑 Draft 和 change 回传形成双向同步及事件环问题。
- `importCodes()` 只合并编码字段：不存在该业务需求；不同卷和同卷新版本都必须以新输入为准全量替换所有字段。

当前结论状态：用户确认统一显式 `setPaper(PaperSchema)`。首次初始化和后续替换使用同一入口，均全量原子替换；第 51 节进一步确认每次调用都清空旧校验状态、展示第一页且不自动校验，并删除 initialPageId。

## 46. generateCodes / clearCodes 的输出方式（已确认）

### 46.1 显式命令同步返回最终 PaperSchema。已采纳

```ts
interface CodingPaperCommands {
  setPaper(paper: Readonly<PaperSchema>): void
  generateCodes(): PaperSchema
  clearCodes(): PaperSchema
  getPaperSchema(): PaperSchema
}
```

- `generateCodes()` 和 `clearCodes()` 都是纯内存、同步的 Schema 操作，不包含网络、文件或其他异步步骤。
- 两个方法都先在操作副本上完成全部修改，再原子替换内部 Draft，并同步返回与内部内容一致但引用隔离的完整 PaperSchema 快照。
- 显式命令不发出 `change`，避免同一次操作同时通过返回值和事件产生两个输出通道。
- 用户在 Coding.vue 中手工输入时只通过包内 change 逐层更新 CodingPaper Draft，不再向宿主发出 `change(PaperSchema)`；宿主需要数据时调用 getPaperSchema()。
- 内部异常直接抛出，且不得替换当前 Draft；不返回数量摘要，也不使用 `applied/rejected` 联合结果。

### 46.2 被否决方案

- `void + change`：宿主主动调用命令后仍需额外监听事件才能取得结果，并容易重复处理。
- `return PaperSchema + change`：同一变更存在两个输出通道，无法形成单一消费约定。
- Promise 命令结果：当前生成和清空没有异步行为，也不存在预期业务拒绝状态。

当前结论状态：用户确认同步返回完整、引用隔离的 PaperSchema，并取消 generateCodes / clearCodes 的 change 事件。下一项确认是否提供主动读取当前 Draft 的方法。

## 47. 主动读取当前 PaperSchema（已确认）

```ts
interface CodingPaperCommands {
  getPaperSchema(): PaperSchema
}
```

- `getPaperSchema()` 同步返回当前内部 PaperSchemaDraft 的完整、引用隔离快照。
- 该方法只读取数据，不修改 Draft、不触发校验、不发出 `change`。
- 返回的是当前编辑结果，不保证编码合法；宿主保存时应先显式调用 `validate()`。
- 首次 `setPaper()` 前调用属于开发期错误，直接抛出异常。
- CodingPaper 当前不提供公共 change 事件；getter 是宿主保存、暂存或诊断时读取完整状态的唯一入口。

推荐保存顺序为：先 `await validate()`；无效时默认定位到第一个出错页面，有效时再调用 `getPaperSchema()` 并提交保存。

当前结论状态：用户确认增加同步、无副作用、返回引用隔离快照的 `getPaperSchema()`。下一项确认 validate 失败时的 UI 展示链路和公开返回格式。

## 48. validate 的题级下发、默认定位与公开返回（已确认）

```ts
interface CodingValidationResult {
  valid: boolean
  issues: readonly CodingIssue[]
}

interface CodingQuestionProps {
  issues: readonly CodingIssue[]
}
```

- 公开 `validate()` 执行整卷校验并返回 Core 的完整扁平 issues，不裁剪、不转为 primaryIssue，也不只返回首个错误。
- CodingPaper 按 `pageId + questionId` 把完整结果分组；每个 Coding.vue 收到属于本题的全部 issues。
- CodingPaper 不规定题型组件展示一条、全部或合并后的提示，也不替 Coding.vue 选择主错误；展示方式属于题型 UI 内部职责。
- `validate()` 无效时默认按 PaperSchema 的页面和题目顺序切换到第一个包含错误的页面；有效时不改变当前页。
- 错误页尚未挂载时，CodingPaper 先保存全量 ValidationState，再切页挂载 CodingPage；页面内各 Coding.vue 随后通过 issues prop 收到各自全部错误。
- Promise 在整卷校验结果写入响应式状态并完成默认页面切换后 resolve，宿主最终取得同一份完整 `CodingValidationResult`。
- 校验不通过是正常返回 `valid: false`，不会 reject Promise；内部异常才 reject。

当前结论状态：用户确认每题接收全部错误信息，展示由 Coding.vue 自行决定；validate 默认定位到第一个出错页面，并向宿主返回整卷全量扁平错误。页内滚动和聚焦的最终结论见第 49 节。

## 49. validate 失败后的页内定位（已确认）

- 整卷校验失败时，CodingPaper 默认切换或保持在按 PaperSchema 顺序确定的第一个错误页面，并滚动到该页第一道错误题的组件根节点。
- 页面尚未挂载时，先写入全量 ValidationState 并完成页面切换；CodingPage 挂载后再依据 `questionId` 持有的题目根节点引用执行滚动。
- CodingPaper 和 CodingPage 不选择 primaryIssue、不解析 `paths`，也不尝试定位题型内部的具体输入框。
- 默认行为不自动聚焦输入框，避免外层替 Coding.vue 决定错误展示优先级，也不要求所有题型实现统一的聚焦协议。
- 每个 Coding.vue 仍收到本题全部 issues，并自行决定题内字段标记、错误文案和展示顺序。

当前结论状态：用户确认“首错页 + 首道错误题滚动定位、不自动聚焦输入框”。下一项确认 `validate()` 是否仍需保留 `reveal` 选项，还是固定为这一套默认行为。

## 50. validate 参数收敛（已确认）

    validate(): Promise<CodingValidationResult>

- 当前删除 `reveal: 'none' | 'first'` 选项，公开方法不接收参数。
- 校验通过时更新并清除旧错误状态，不改变当前页；校验失败时固定执行第 48、49 节确认的“首错页 + 首道错误题滚动定位、不自动聚焦”行为。
- CodingPaper 的公开 validate 面向保存门禁这一项现有工作流；需要无 UI 副作用的纯校验时，内部或其他调用方应直接使用 wj-core 的纯校验入口。
- 如果未来出现明确的“不跳转”或其他定位需求，再为 validate 增加可选参数；无参数调用语义保持不变，因此该扩展可以向后兼容。

当前结论状态：用户确认当前删除 reveal 选项，不为尚未出现的行为提前增加分支；以后有实际需求时再扩展。后续公共 API 收敛见第 51 节。

## 51. CodingPaper 五项集中确认：初始化、输出与分页（已确认）

### 51.1 setPaper 初始化新卷面会话

- 每次 setPaper() 都等同于初始化一个新卷子；不同卷和同卷新版本没有差异。
- 全量替换 PaperSchemaDraft，清空旧 ValidationState，把 currentPageId 设为新卷第一页。
- setPaper() 不自动校验，不提供 initialPageId，也不发出公共事件。

### 51.2 CodingPaper 当前不提供公共事件

- 用户手工输入后不向宿主发出 change(PaperSchema)；宿主保存或确有需要时调用 getPaperSchema() 主动读取引用隔离快照。
- 页面切换不发 interaction 或其他通知事件；宿主通过自己发起的分页命令及 getCurrentPageId() 获取结果。
- 实时同步、自动保存、脏状态提示或分页埋点等需求当前均不存在，未来出现后再增加对应事件。
- 本节只收敛 CodingPaper 的公共事件；Coding.vue 和 CodingPage 之间仍可使用包内 change 协议。

### 51.3 分页 UI 与状态所有权

- CodingPaper 不渲染上一页/下一页控件，也不提供 navigation slot；按钮的位置、样式、权限和点击入口由宿主决定。
- CodingPaper 仍持有 currentPageId、实际页面切换和校验门禁；宿主通过 ref 调用分页命令。

    getCurrentPageId(): string | undefined
    goToPage(pageId: string): boolean
    previousPage(): boolean
    nextPage(): boolean

- 返回 true 表示实际完成页面切换；返回 false 表示位于边界，或者开启门禁时当前页错误阻止了切换。
- goToPage() 传入不存在的 pageId 属于调用错误，直接抛出异常；所有依赖试卷的命令在首次 setPaper() 前调用同样抛出异常。

### 51.4 宿主可配置翻页门禁

    blockPageChangeOnError?: boolean // default true

- true 时，分页命令同步执行整卷校验并更新 ValidationState，只以当前页 issues 判断是否阻止离开；其他页错误不阻止当前页切换。
- false 时，错误仍可由输入后的实时校验展示，但不以错误阻止 previousPage()、nextPage() 或 goToPage()。
- 配置只决定错误是否阻止普通翻页，不改变 Draft，也不影响公开 validate() 的整卷保存门禁和首错页定位。
- validate() 为定位错误而执行的内部页面切换不受普通翻页门禁阻止。

当前结论状态：五个问题已集中确认。CodingPaper 当前使用“无公共事件、无内置分页 UI、宿主发起命令、组件持有分页状态和可配置门禁”的最小公共 API。

## 52. 题型输入 change 与同步整卷校验（已确认）

- Coding.vue 只知道 QuestionSchema 和本题 issues；输入变化后发出包内 change(nextQuestionSchema)。
- CodingPage 只知道 PageSchema；它根据内部结构路径替换对应题目，再发出包内 change(nextPageSchema)。
- 只有 CodingPaper 知道完整 PaperSchemaDraft。它消费页面 change、替换内部 Draft，然后同步调用 Core 的 validatePaperCodes() 并整体替换 ValidationState。
- Coding.vue 和 CodingPage 不知道 Draft 概念，不直接修改父级 prop，不使用深度 watcher、事件总线或父组件 ref。
- Vue 自定义事件处理与 Core 校验在同一调用栈完成；Vue 将新 issues 渲染到 DOM 属于后续响应式渲染。
- 每次输入变化后直接同步执行整卷校验，不使用 200ms debounce、timer 或两套题级/卷级异步结果。只有性能测试证明存在实际输入卡顿时才重新设计优化。
- 自动校验只更新 ValidationState，不切页、不滚动，也不向宿主输出结果。
- 从 Coding.vue 视角，issues 由父组件 prop 传入；从包边界看，这些错误由 CodingPaper 调用 Core 生成，不是宿主传入。
- 公开 validate() 的 Core 校验部分仍是同步的；返回 Promise 只因为失败时可能需要切页、等待 CodingPage 挂载并滚动到题目根节点。

当前结论状态：用户确认子组件内部统一使用 change，不暴露 Draft 命名；CodingPaper 接收变化后同步执行整卷校验，不引入防抖异步窗口。

## 53. 重复编码的单向占用与结构化引用（已确认）

    interface CodingIssueReference {
      pageId?: string
      questionId: string
      path: readonly (string | number)[]
    }

    interface DuplicateCodingIssue extends CodingIssueBase {
      rule: 'duplicate-code' // 示意值，最终字面量随 CodingRule 目录统一
      duplicateOf: CodingIssueReference
    }

- Core 按已确认的 Paper/Page/Question/题内字段稳定顺序逐个处理编码。
- 当前编码先执行必填、格式和其他自身规则；未通过自身规则的值不进入已占用索引。
- 第一个通过自身规则且尚未出现的编码登记为合法占用位置。后续相同编码只给后续位置生成重复 issue，不反向给首次位置报错。
- 每个后续重复 issue 的 questionId 和 paths 指向当前错误题及字段，duplicateOf 单向指向首次合法占用位置。
- 不提供 conflicts 数组。若整卷 N 个位置均为同一合法格式编码，第一处无重复错误，后续 N-1 处各有一条 issue，并全部指向第一处；完整 issues 已包含所有后续重复位置，不产生平方级引用数据。
- 普通 Coding.vue 始终可以直接展示 message 并用 paths 标记本题字段，无需判断错误类型。只有需要重复错误专属展示或跳转的消费者才通过 rule 判别并读取 duplicateOf。
- duplicateOf 是重复规则的必填字段，而非所有 CodingIssue 的可选猜测字段；最终 CodingIssue 使用以 rule 为判别字段的联合类型。非重复规则不得携带 duplicateOf。
- 相同规则也适用于同一道题内的多个编码字段：首个合法字段占用，后续重复字段报错并指向首个字段。

当前结论状态：用户确认“首次合法位置天然正确、后续重复位置报错”的统一规则，并保留单个 duplicateOf 供宿主结构化展示或定位。

## 54. 固定题型范围与未知题型过滤（已确认）

- 当前只支持既定的 17 个题型。未知题型不进入 Edit、Coding、Preview 或 Answer 的业务链路，也不提供兜底渲染。
- 不支持宿主在运行时动态注册题型组件，不支持覆盖内置题型映射，也不预留公共题型注册表。
- 未知题型在 Core 默认入站 Adapter 中直接从试卷树删除；后续 CodingPage、Answer 等消费者只面对已支持题型。
- 对于受支持题型，字段变化属于已知的数据演化路径，由 Core 内置 Adapter 处理；不把已知题型的字段演化扩大为“未知字段”或运行时插件问题。
- UI 的题型分派采用包内固定映射。若 Adapter 之后仍出现未知题型，属于内部不变量被破坏，应直接暴露开发期错误，而不是静默渲染空组件。

当前结论状态：用户确认“固定 17 题型、未知题型过滤、无动态注册”。未知题型的过滤入口与 `setPaper()` 入站链路见第 55 节。

## 55. PaperInput 必经 Adapter 与 setPaper 原子语义（已确认并同步冻结契约）

目标公共入口为：

```ts
interface CodingPaperCommands {
  setPaper(input: Readonly<PaperInput>): void
}
```

`PaperInput` 表示宿主取得的原始试卷输入；其精确字段以 Core 入站契约最终定义为准。本节确认的是 `setPaper()` 接收原始输入，而不是要求宿主先构造已归一化 `PaperSchema`。

- `setPaper()` 是 Coding 业务的必经入站路径。CodingPaper 在内部同步调用 Core 默认 Adapter 流水线，完成解析、已知版本演化、未知题型过滤和 PaperSchema 归一化，然后才创建新的 PaperSchema Draft。
- Adapter 由 Core 自动执行，宿主不需要也不应该在调用 `setPaper()` 前手工编排 Adapter。
- 当前不支持自定义 Adapter：不提供 `adapters` prop、实例注册方法或全局注册表。将来只有出现明确业务需求时才重新讨论扩展点。
- 整个过程在工作副本上同步完成。成功后一次性替换 Draft、清空旧 ValidationState，并把 currentPageId 设为新卷第一页；不自动执行编码校验。
- 未知题型被过滤属于正常归一化结果，不构成 `setPaper()` 失败。
- 原始 JSON 无法解析或基础试卷结构非法时，`setPaper()` 直接抛出异常，不返回 `applied/rejected` 或部分成功结果。
- 首次调用失败时 CodingPaper 保持 empty；后续换卷失败时保留旧 Draft、currentPageId 和 ValidationState，不产生部分更新。
- 当前不新增自定义错误类；应保留底层错误信息及 cause，待出现真实的错误分类需求后再设计稳定错误码。

本节修订了第 42、45 节中“宿主传入完整、已归一化 PaperSchema”的早期结论。用户已于 2026-07-29 明确授权修改冻结契约，相关边界已同步到 `docs/archive/legacy-documents/02-重构决策.md`、`docs/archive/legacy-documents/03-架构设计.md`、`docs/archive/legacy-documents/03-架构设计-core.md` 和 `docs/archive/legacy-documents/03-架构设计-ui.md`。本节目标现已成为生效的冻结契约。

## 56. 空页默认保留与 Answer 显式清理（已确认）

- Core 默认 Adapter 过滤未知题型时只删除对应题目节点，不连带删除因此变空的 Page。
- 所有消费场景默认保留空页。Edit 和 Coding 不需要提供空页清理能力；其他场景也不得在未显式调用时擅自清理。
- Answer 的 Paper runtime 提供同步显式方法：

```ts
paper.removeEmptyPages(): void
```

- 该方法默认不调用，是否清理由 Answer 宿主决定。
- “空页”只指 `questions.length === 0`。包含说明段落、隐藏题、非必答题等内容的页面都不视为空页。
- 删除后保持剩余页面的原有顺序和 `pageId`，并原子更新 Answer runtime 的 pages、questionMap 等派生结构。
- 方法可重复调用且结果幂等，不返回删除摘要。
- 现有 Answer 源码在逐题展示或部分随机化路径中存在条件性过滤空页的行为；实施迁移时应按本节统一为“默认保留、宿主显式清理”，本轮只确认设计，不修改源码。

当前结论状态：用户确认所有场景默认保留空页，仅 Answer 提供由宿主自行调用的 `removeEmptyPages()`。

## 57. Draft 放弃修改与未保存状态归属（已确认）

### 57.1 不提供 resetPaper

- CodingPaper 不提供 `resetPaper()`、题级 reset 或页级 reset，也不在内部保存一份可回退的基线 Draft。
- 宿主需要放弃当前修改时，使用自己保留的原始 `PaperInput` 再次调用 `setPaper(input)`。
- 该调用完全复用第 55 节语义：重新执行 Core 默认 Adapter、全量替换 Draft、清空 ValidationState、展示第一页且不自动校验。
- 重新调用 `setPaper()` 不被定义为“局部重置”或“撤销”，而是初始化一个新的卷面会话；不同卷、同卷新版本和放弃修改后的重新载入使用同一入口。

### 57.2 未保存状态完全由宿主负责

- CodingPaper 不维护 dirty 标记，不提供 `isDirty()`、`markSaved()` 或 dirty-change 事件，也不弹出离开确认框。
- CodingPaper 不因为当前 Draft 已发生变化而阻止 `setPaper()`、页面卸载或宿主路由切换。
- 只有宿主知道保存请求是否成功、何时算作已保存，因此宿主负责保存基线、未保存比较、换卷/关闭/路由离开确认。
- 宿主需要判断时主动调用 `getPaperSchema()`，并与自己持有的已保存数据比较；CodingPaper 不持有第二份基线或内容 hash。

当前结论状态：用户确认不增加重置和 dirty 公共面。放弃修改复用 `setPaper(originalInput)`，未保存数据治理属于宿主工作流。

## 58. Coding 的 Vue 三版本验收矩阵与门禁（已确认）

### 58.1 两级兼容矩阵

- 固定 17 个题型的 Coding.vue 都必须分别在 Vue 2.6、Vue 2.7、Vue 3 环境中执行冒烟验收，共 51 个基础单元。
- 每个题型的三版本冒烟至少覆盖：SFC 可编译、组件可挂载、基础输入能够发出包内 change、issues prop 更新能够反映到组件状态/UI。
- 完整题型业务行为测试只维护一套，不把每条边界用例机械复制到三个 Vue 版本；主测试版本和具体 runner 留给工具矩阵议题确认。
- CodingPaper 整卷主流程在三个 Vue 版本各执行一条端到端组件流程，覆盖 setPaper、当前页渲染、题型输入、校验状态更新和宿主分页命令。

### 58.2 PR 与发版门禁

- 本地 `npm test` 是快速入口，只运行单版本主测试集，不要求开发者每次本地修改都等待三版本矩阵。
- 每个 PR 的完整门禁 `npm run verify` 必须运行 Vue 2.6/2.7/3 全部兼容矩阵；三版本兼容是合入条件，不后置到 nightly。
- 发版前重新运行同一套 `npm run verify`，不为发版建立一套与 PR 不同的通过标准。
- nightly 可以补充诊断或环境覆盖，但不能替代 PR 和发版的三版本门禁。

当前结论状态：用户确认“两级矩阵 + PR/release 共用完整 verify”。所有题型都跨三版本冒烟，完整行为测试不做三倍复制。

## 59. wj-ui 公共导入路径采用显式白名单（已确认）

- `package.json#exports` 使用显式白名单，不以通配符公开整个物理目录。
- 公共路径至少包含包根入口、`wj-ui/questions/<type>` 题型子入口、`wj-ui/shell` 和 `wj-ui/style.css`；最终逐项名称与导出符号在发布产物议题中定稿。
- 固定 17 个题型的公共子路径逐项声明。新增题型或公共入口需要显式修改 exports，不能依赖文件落入某目录后自动成为公共 API。
- 宿主不得直接导入 `wj-ui/src/*`、相对深入内部文件或未列入 exports 的实现路径。
- 显式子路径为 webpack 4 宿主提供可靠按需导入入口，避免把 tree-shaking 是否生效作为不必要前提。
- 否决“只有根入口”：旧宿主可能编译所有题型；否决“通配符公开内部目录”：会把物理目录和内部文件名永久冻结为公共契约。
- 本节只确认导入路径策略；根入口具体导出哪些符号、SFC/JS/types/CSS 的实际产物形态及 peerDependencies 仍是下一项。

当前结论状态：用户确认使用显式导出白名单，在按需导入和内部目录可演化之间保持清晰边界。

## 60. wj-ui 发布产物、根入口与 peerDependencies（已确认）

### 60.1 发布产物采用“模板源码保留、TypeScript 逻辑预编译”

```text
dist/
├── index.js
├── index.d.ts
├── shell.js
├── shell.d.ts
├── questions/<type>/
│   ├── index.js
│   ├── index.d.ts
│   ├── Edit.vue
│   ├── Answer.vue
│   └── Coding.vue
├── internal/
│   ├── vue-compat/*.js
│   └── bindings/**/*.js
├── types/
└── style.css
```

- `.vue` 模板保留到发布物中，由宿主自己的 Vue compiler 编译为对应 Vue 2.6、Vue 2.7 或 Vue 3 render function；发布 SFC 不包含 `<style>`、`<style scoped>`、预处理器样式块或 CSS import。
- SFC 使用普通 `<script>`，不使用 `<script lang=ts>`；宿主不需要 TypeScript loader 或 TypeScript Babel preset。
- `internal/bindings`、controller 和兼容辅助层中的 TypeScript 在包内预编译为 JavaScript；公共入口同时发布可解析的 `.d.ts`。
- 作者态样式集中在 `src/styles/`，使用库前缀 BEM；CSS 统一预编译为唯一 `style.css`，由宿主显式引入一次。组件导入本身没有样式副作用。
- 不再额外维护 Vue 2 / Vue 3 两套已编译 render-function 组件 JavaScript；跨版本模板是否可编译由真实消费者 fixture 验证。

### 60.2 公共入口职责

- 包根入口只导出稳定的顶层编排组件和公共类型；当前 Coding 面对宿主的顶层入口是 `CodingPaper`。
- `CodingPage`、内部 bindings、vue-compat 和题型分派表属于包内实现，不从根入口导出。
- 根入口不聚合导出固定 17 个题型的全部 Edit/Answer/Coding SFC，避免旧 webpack 宿主在不可靠的 tree-shaking 下编译整包题型。
- 每个题型通过已确认的 `wj-ui/questions/<type>` 显式子路径导出本题型的 Edit、Answer、Coding 组件及其公共 props/types。
- 可选壳组件只从 `wj-ui/shell` 导出；样式只从 `wj-ui/style.css` 导出。没有列入 exports 的物理文件均不是公共 API。
- 公共入口清单同时生成现代 `exports` 与 webpack4 使用的真实目录、`index.js` / `index.d.ts`；根 `main` / `module` 指向同一 ESM 文件，根 `types` 指向对应声明，不提供 `require` 条件。
- 包内 ESM、复制后的 SFC script 和声明中的相对 import 使用明确 `.js` 扩展名。内部文件可为 SFC 相对引用保留在包内，但不列入 exports，也不形成公共兼容承诺。
- 组件值使用不绑定 Vue 2/3 专属类型的最小结构声明；公共 Schema、props、events、slots、命令和 ref 方法以独立框架无关接口导出，不发布全局 `declare module '*.vue'`。

### 60.3 运行时依赖边界

- `vue` 与 `wj-core` 均声明为 `peerDependencies`，不打包进 `wj-ui` 产物；`wj-core` 使用与实际发布版本匹配的语义化范围。
- `vue` peer range 覆盖受支持的 Vue 2.6、Vue 2.7 和 Vue 3，不把三套 Vue runtime 作为直接依赖安装。
- Vue peer 使用实际验证区间的显式并集，不以笼统跨主版本范围代替验证；每条支持线至少覆盖声明下界和一个当前维护版本。`wj-core` peer 下界表示 UI 实际需要的最低契约，使用新 Core 能力时提高并重新验证；两者均为必需 peer。
- 不依赖 `vue-demi` 或 `@vue/composition-api`。Vue 2/3 兼容来自单套 Options API 公共子集、薄 SFC 和真实消费者验证。
- registry 可用前，UI 开发和门禁通过 Core 的实际 tarball 或未提交的 `yalc` 内容取得 peer；提交的 manifest/lock 不绑定 sibling、`.yalc` 或临时 tarball 路径。发布产物仍把 Core 声明为必需 peer，不标记 optional。
- 运行时依赖按 peer/dependencies/devDependencies 明确分类，当前不使用 optionalDependencies。构建默认 externalize peer 和普通 runtime dependencies；只有进入显式 allowlist、记录原因的依赖才可内联，且不得同时保留为发布 dependencies。

本节修正了讨论开始时“发布未编译 SFC + TS”的不准确表述：保留的是模板源码，不是让宿主编译 TypeScript。用户随后明确授权同步冻结契约；旧的“发未编译 SFC + TS”及 Vue 2.6 Composition API peer 描述已修订到 `docs/archive/legacy-documents/02-重构决策.md`、`docs/archive/legacy-documents/03-架构设计.md` 和 `docs/archive/legacy-documents/03-架构设计-ui.md`，`docs/archive/legacy-documents/03-架构设计-core.md` 不受此次变更影响。

当前结论状态：用户确认采用单套混合发布物，不发布第二套 render-function 组件产物；根入口保持精简，题型、shell 和 CSS 使用显式子路径。
