# UI 架构

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/03-架构设计-ui.md`

## 1. 立场

| 项 | 结论 |
|---|---|
| 仓 | 新建独立仓 `wj-ui`（D-097） |
| 形态 | 保留单套 SFC 模板；SFC 只含 template + 普通 JavaScript script，不含或导入样式；internal TypeScript 预编译为 JS/声明；`src/styles/` 统一预编译为唯一 `style.css`（D-011） |
| Vue | Vue 2.6/2.7/3 Options API 公共子集；peer `vue` + **`wj-core`**；无 vue-demi/composition-api |
| UI 框架 | **自研**，不用 element / iview / view-design（D-012） |
| 粒度 | 题型**必含**；Page/Paper **默认壳可选**（D-090） |

---

## 2. 组件分层

```
宿主
  │
  ├─【可选】shell：PaperShell / PageShell / NavPanel / Countdown …
  │         子路径：wj-ui/shell（D-106）
  │
  └─ question：题型组件（必含）
            │  按面接收 Answer runtime 或 Edit/Coding Schema Draft（D-105 修订）
            ▼
         wj-core Paper / Question
```

| 层 | 职责 | 是否必须用 |
|---|---|---|
| **question** | 单题作答/出题/编码 UI；调 core 题型 API | ✅ 接入必用 |
| **shell** | 默认分页、导航、倒计时、Paper 布局 | ❌ 可自研替换 |
| **richtext** | 编辑器 + 只读渲染；四类数据通道 | 题干/选项依赖 |
| **shared** | 无业务的 building blocks（选项行、错误提示…） | 内部 + 可导出 |

---

## 3. 四面代码组织（D-105 · 推荐已采纳）


```
wj-ui/src/
├── questions/
│   ├── single/
│   │   ├── Edit.vue          # 出题
│   │   ├── Answer.vue        # 答题；preview = Answer + readonly
│   │   ├── Coding.vue        # 编码手册
│   │   └── shared.ts         # 本题型共用（选项渲染辅助等）
│   ├── multiple/
│   └── …                     # 固定17题型；无未知题型占位
├── shell/                    # 可选默认壳（子路径导出）
│   ├── PageShell.vue
│   ├── PaperShell.vue
│   ├── NavPanel.vue
│   └── Countdown.vue
├── richtext/                 # 边界定，选型待定（§7）
├── styles/
│   ├── tokens.css            # CSS 变量（D-022）；命名待定
│   └── index.ts → 构建产出 style.css
├── shared/
└── index.ts                  # 主入口：题型 + shared；不含 shell 亦可
```

**与 D-042 的关系**：`edit` / `answer` / `coding` 是**面的概念与导出别名**，不是三套互不相干的顶层拷贝树。

```ts
// 按需
import { SingleAnswer } from 'wj-ui/questions/single'
import { PageShell } from 'wj-ui/shell'
```

**预览**：无独立面目录；`Answer` 接受 `readonly`（或 `mode="preview"`）即可。


---

## 4. ui ↔ core 绑定（D-105，契约 V0 补充）


Answer/Preview **采用** `QuestionBinding` / `QuestionController` 包装 core `Question`：

```ts
interface QuestionBinding {
  viewState: QuestionViewState
  commands: QuestionCommands
}
```

Answer 组件渲染 `viewState`，用户操作调用 `commands`。binding/controller 内部持有 `BaseQuestion`，并通过事件、版本号或订阅机制把 core 状态同步成 Vue2/Vue3 可用的响应式状态。

Edit 接收 `QuestionSchema` 的编辑副本。CodingPaper 接收宿主选择的一份完整原始 `PaperInput`，自动调用 Core 默认 Adapter 形成 `PaperSchema` 编辑副本，再把当前页各题 `QuestionSchema` 交给对应 Coding.vue。`paperJson` / `paperCodeJson` 的选择属于宿主，ui 不读取业务字段名。二者都不创建 Answer runtime，也不实现跨题作答规则。

binding/controller 可调用：

- `question.getAnswer()` / `setAnswer` / `setInputAnswer` …
- 可见性读 `question.visible`（由 RuleEngine 经 Paper 设置，组件不自算）
- 需要时订阅 `paper.events`（由 props 传入 `paper` 或 inject——**默认 props 传入 Paper/events，避免隐式全局**）

```
┌─────────────┐     commands / viewState     ┌────────────────────┐
│  Answer.vue │ ◄──────────────────────────► │ QuestionBinding    │
│  (ui)       │                              │ / Controller       │
└─────────────┘                              └─────────┬──────────┘
                                                        │
                                                        ▼
                                               ┌──────────────┐
                                               │ BaseQuestion │
                                               │ (core)       │
                                               └──────────────┘
```

| 做 | 不做 |
|---|---|
| Answer 通过 binding/controller 把用户操作写回 question runtime | 不实现跨题规则 |
| Edit 编辑 QuestionSchema 副本；CodingPaper 从 PaperInput 创建并持有 PaperSchema Draft | 不 mutate 宿主输入引用（D-101） |
| Answer readonly 时禁用输入 | Edit/Coding 不进入 AnswerMap |
| 公开 Coding.vue 通过公共 change 输出新 QuestionSchema；CodingPage 再用包内协议更新整卷 Draft | 不把 QuestionBinding 用于 Edit/Coding |

### 4.1 CodingPaper 入站与题型分派

```ts
interface CodingPaperCommands {
  setPaper(input: PaperInput): void
  getPaperSchema(): PaperSchema
  generateCodes(): PaperSchema
  clearCodes(): PaperSchema
  validate(): CodingValidationResult<PaperCodingIssue>
  revealFirstIssue(result: CodingValidationResult<PaperCodingIssue>): Promise<void>
  goToPage(pageId: string): boolean
  previousPage(): boolean
  nextPage(): boolean
}
```

- `setPaper()` 是首次初始化和后续换卷的统一入口，不接收 paper prop，也不要求宿主预先归一化 `PaperSchema`。
- CodingPaper 同步调用 Core `normalizePaperInput()`，在工作副本上完成解析、版本演化、未知题型过滤和归一化。成功后原子替换 Draft、清空 ValidationState、展示第一页且不自动校验。
- 首次调用失败时保持 empty；后续换卷失败时完整保留旧 Draft、currentPageId 和 ValidationState。错误直接抛出，不返回 applied/rejected 或部分结果。
- CodingPage 使用包内固定映射分派 17 个题型的 Coding.vue；不提供动态注册、宿主覆盖或未知题型兜底组件。若归一化后仍出现未知题型，直接暴露内部不变量错误。
- Core 默认 Adapter 过滤题目后保留空 Page；CodingPaper 不提供空页清理能力，也不自动跳过空页。
- `generateCodes()` 以当前 Draft 为起点覆盖整卷为 `a1...aN`；`clearCodes()` 覆盖整卷为 `''`。两者同步原子提交、返回引用隔离的完整 PaperSchema，不发公共事件、不自动校验，并把旧 ValidationState 重置为“未校验”。
- `getPaperSchema()` 同步返回当前完整、引用隔离的 Draft 快照，不触发校验。
- `validate()` 在当前调用栈完成整卷校验、替换 ValidationState 并返回全量扁平 issues；它不翻页、不滚动，也不返回 Promise。
- `revealFirstIssue(result)` 是独立异步 UI 命令。它读取传入结果的第一条 issue，绕过分页门禁切到目标页，等待一次 Vue `nextTick` 后滚动到题目根节点；不自动聚焦。宿主可以不调用。
- CodingPaper 不内置分页按钮。宿主通过 ref 调用分页命令，并用 `blockPageChangeOnError`（默认 true）选择是否以当前页错误阻止离开；关闭后宿主拥有自由翻页权。
- `pages: []` 是合法状态：不渲染 CodingPage；validate 返回 `{ valid: true, issues: [] }`，前后翻页返回 false，reveal 无操作，不存在的 pageId 仍直接抛出。

### 4.2 Coding.vue 公共契约与内部传播

- 每个 `wj-ui/questions/<type>` 公共子路径导出本题型 Edit、Answer、Coding。因此 Coding.vue 接收 QuestionSchema 和本题全部 issues 的 props，并发出 `change(nextQuestionSchema)`；这属于公共组件契约。
- CodingPage 接收 PageSchema，通过题型固定映射挂载 Coding.vue，替换变化题目后再向 CodingPaper 提交新 PageSchema。这一逐层传播、题型映射和 Draft 提交协议属于包内实现。
- CodingPaper 收到题型输入后在同一调用栈更新 Draft 并执行整卷校验，不使用 debounce。Vue 根据新的 issues props 更新 UI；每题如何展示全部错误由对应 Coding.vue 决定。
- 每个 Coding.vue 根节点带包内 `data-coding-question-id`。CodingPage 只在自身 DOM 子树中按 questionId 查找题目根节点，不使用全局 document；CodingPaper 定位只使用 pageId + questionId，不解析字段 path。
- CodingPaper 不提供公共 `change`、`interaction`、dirty 或 reset 事件/API。宿主保存时主动 validate，再通过 `getPaperSchema()` 读取；放弃修改时重新调用 `setPaper(originalInput)`。

### 4.3 编码 Excel 模板与导入边界

- 保留 admin 的现有用户能力：下载包含当前卷编码的模板，编辑“变量名”后批量导入；不是空白模板，也不是增量补丁。
- 文件层保持现有兼容格式：文件名“`{试卷名称}编码手册.xlsx`”、工作表 `Sheet1`、读取首工作表、支持 `.xls/.xlsx`、5 MB 上限；八列表头及顺序固定为“题号、变量名、题型、题干、选项或子题、题目ID、编码ID、编码顺序”。
- UI/宿主负责文件选择、大小和扩展名检查、XLSX 解析/生成、Blob 与下载，不把 `xlsx`、`file-saver` 或浏览器文件 API 下沉到 Core。
- Core 负责八列结构化行的导出映射、结构校验、字段定位和全量应用；CodingPaper 负责在当前 Draft 的操作副本上调用并原子替换。具体公开命令签名在正式详细设计中确认，不把文件对象传入 Core。
- 导入缺少题目或字段时清空对应编码，未知题目 ID 忽略；现有表格题、清单题遗漏清空的实现缺陷按该正式语义修正。可应用但编码非法的内容保留在 Draft，ValidationState 重置为“未校验”，不在导入命令中自动定位错误。
- 题型到八列行的映射、嵌套编码顺序和全量清空行为必须以现有 admin 导出/导入样本建立特征测试，保证重构不改变成功结果和模板兼容性。

### 4.4 Answer / Preview 空页策略

- Answer 和 Preview 默认按 Paper runtime 的 pages 原样渲染，不自动删除空页。
- Answer 宿主确有需要时，可在合适的业务时机显式调用同步的 `paper.removeEmptyPages()`；UI shell 不代替宿主调用。
- `removeEmptyPages()` 只删除 `questions.length === 0` 的 Page。Preview、Edit、Coding 不提供对应 UI 命令。

---

## 5. 默认 shell（D-106）

| 项 | 结论 |
|---|---|
| 包 | **同包** `wj-ui` |
| 入口 | **子路径** `wj-ui/shell`，便于 tree-shake / 不装壳的宿主零成本 |
| 内容 | PageShell · PaperShell · NavPanel · Countdown …（按 Step 3 最薄需求和 Step 7 公共能力扩面分期） |
| 宿主 | 可完全不用，自研壳 + 只用 `questions/*` |

shell **只编排**：调 `paper.nextPage`、展示 `progress`、渲染当前页 `question` 列表并挂载对应题型组件；逻辑仍在 core。

---

## 6. 样式

| 项 | 结论 | 状态 |
|---|---|---|
| 隔离 | 库前缀 BEM（如 `wj-`） | ✅ D-015 |
| 换肤 | CSS 变量；派生色也走变量 | ✅ D-022 |
| 发布 | 预编译 `style.css`，宿主单独引入 | ✅ |
| **token 体系** | **CSS 变量 `--wj-*`，按交互状态组织（§6.1）** | ✅ **D-092 已定** |
| 兼容边界 | 不承诺 IE，不发布 IE 专用样式；旧环境适配由宿主负责（§6.3） | ✅ D-002/D-092 |
| **自适应** | **px + CSS 变量；响应式换 token 值，不用 rem、不吃宿主基准（§6.4）** | ✅ **D-093 已定** |

**约定**：宿主不要对库根节点使用 `v-scoped`（F-047）。

**样式边界（V0 冻结）**：

- 库通过 `wj-` 前缀、BEM 与 CSS 变量避免**主动污染宿主**。
- V0 不采用 Shadow DOM，也不承诺阻止宿主业务系统用全局样式覆盖组件库。

### 6.1 token 清单（D-092 · 面向交互状态）

>
> **下列为初始集**：随题型组件开发按需扩展/调整，**不写死数量**；新增变量须沿用命名前缀 `--wj-` 并归入对应交互状态分组。

```css
:root {
  /* ===== 品牌色（宿主可覆盖/换肤） ===== */
  --wj-primary: #2196f3;              /* 主色：选中态、focus 态 */
  --wj-primary-hover: #1976d2;        /* 主色 hover（独立定义，不用 shade()） */
  --wj-danger: #f44336;               /* 危险色：必答标记、错误提示（统一一个红） */
  --wj-danger-bg: #ffebee;            /* 危险/错误背景（轻提示） */

  /* ===== 中性色（库默认值） ===== */
  --wj-text-primary: #333333;         /* 题干、选项文字 */
  --wj-text-secondary: #666666;       /* 次要文字、提示 */
  --wj-text-placeholder: #999999;     /* placeholder */
  --wj-text-disabled: #cccccc;        /* 禁用态文字 */

  --wj-border: #dcdcdc;               /* 默认边框 */
  --wj-border-hover: #bdbdbd;         /* hover 边框 */
  --wj-border-focus: var(--wj-primary); /* focus 边框 */

  --wj-bg-default: #ffffff;           /* 选项、输入框默认背景 */
  --wj-bg-hover: #f5f5f5;             /* hover 背景 */
  --wj-bg-checked: #e3f2fd;           /* 选中态背景（主色浅色版） */
  --wj-bg-disabled: #fafafa;          /* 禁用态背景 */

  /* ===== 间距 ===== */
  --wj-spacing-xs: 4px;
  --wj-spacing-sm: 8px;
  --wj-spacing-md: 16px;              /* 对应现状 @mainSpace */
  --wj-spacing-lg: 24px;

  /* ===== 圆角 / 阴影 ===== */
  --wj-radius: 4px;
  --wj-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
```

### 6.2 换肤：宿主如何覆盖

```css
/* 方式1：CSS 覆盖（推荐） */
:root {
  --wj-primary: #5C798D;        /* admin 主题色 */
  --wj-primary-hover: #4a6070;  /* 派生色需一起给（不用 shade） */
  --wj-bg-checked: #e8edef;     /* 选中背景浅色版一起给 */
}
```

```javascript
// 方式2：运行时换肤
document.documentElement.style.setProperty('--wj-primary', '#ff9800')
document.documentElement.style.setProperty('--wj-bg-checked', '#fff3e0')
```

> **换肤代价**：不能只给主色，派生色（`-hover` / `-bg-checked`）要一起给整套。这是"派生色走 CSS 变量、不用 `shade()`"（D-022）的必要成本——换来运行时可换肤。

### 6.3 CSS 变量写法与兼容责任

> **2026-07-30 修订**：组件库只维护自身常规兼容基线，不承诺 IE，也不发布 `style-ie.css`、CSS 变量 ponyfill 或其他 IE 专用产物。某个宿主若需要更老环境，由宿主自行转换样式和补运行时能力，不反向改变组件库发布基线。

以下 4 条仍作为 token 可维护性约束，而不是 IE 降级承诺：

| # | 约束 | 原因 | 反例 |
|---|---|---|---|
| 1 | **所有主题值走 CSS 变量** | 保持统一换肤入口，避免主题值散落 | ❌ `color: #2196f3` |
| 2 | **派生色独立定义，不用 `shade()`** | 编译期函数破坏运行时换肤（D-022） | ❌ `shade(@c,15%)` |
| 3 | **`var()` 不做深层嵌套回退** | 降低解析差异和维护复杂度 | ⚠️ `var(--a,var(--b,var(--c)))` |
| 4 | **变量集中定义在 `:root`** | 形成可发现、可覆盖的默认 token 集 | ❌ 变量散落组件内 |

库仍只发布预编译 `style.css`。宿主自行生成旧环境样式时，该文件属于宿主接入产物，不进入 `wj-ui` 的公共导出、测试矩阵或兼容承诺。

### 6.4 自适应策略（D-093 · 已定）

> **结论**：库内用 **px** 落尺寸，字号/间距等关键尺寸走 **CSS 变量**；自适应 = 宿主用 media query **换一套 token 值**，**不靠 rem 全局缩放**、**不吃宿主 `html` 基准**。

**自适应怎么做（响应式换 token）**：

```css
/* 库默认（PC） */
:root { --wj-font-size: 14px; --wj-spacing-md: 16px; }

/* 宿主想做移动端大字号 —— 覆盖 token 即可，库不改 */
@media (max-width: 768px) {
  :root { --wj-font-size: 16px; --wj-spacing-md: 20px; }
}
```

**边界与已考虑项**：

- **库不吃宿主 `html { font-size }`**：宿主自己的 rem 方案不影响库内布局（隔离）。
- **移动端**：answer 有移动答题壳；移动适配 = 宿主/壳层给一套响应式 token 覆盖，**题型组件本身不内建断点**（保持库无关于具体屏幕策略）。
- **字号 token 纳入 D-092 清单**：`--wj-font-size` 系列作为 token 的一部分，随开发按需扩展。

---

## 7. 富文本（边界定 · 选型待定）

| 项 | 状态 |
|---|---|
| 换 headless（TipTap / ProseMirror 系） | ✅ 方向 D-021 |
| 具体内核、扩展集 | ⬜ **待定** |
| StemModel vs PM schema 谁真源 | ✅ **D-091 方向已定**：呈现归 PM、逻辑归 core StemModel、HTML+blankId 桥接（见下） |
| 四类数据通道双向兼容 | ⬜ 详细设计 + 样本 |
| 公式引擎 | ⬜ 详细设计 |

**D-091 真源分权（方向已定，2026-07-22）**：

```
呈现真源 = ProseMirror doc（ui/richtext）   ← 富文本内容/格式/排版/内嵌表格/公式渲染
逻辑真源 = core StemModel（core/question/common/stem）    ← 填空占位 + 约束 + 跨空规则，零 DOM
桥       = HTML 字符串（持久化） + blankId（inputid，两侧对齐锚）
```

- **HTML → StemModel 抽取** 在 **ui 编辑器侧或 inbound adapter**（有 DOM 环境）完成；core 不解析 HTML。
- 详见 `core.md` §9.1。

**架构边界（先钉住）**：

- **渲染 / 编辑 UI** 在 `wj-ui/richtext`
- **填空约束、跨空求值、blanks 结构** 逻辑在 `wj-core` 的 `core/question/common`
- 出题编辑器改 HTML/文档 → 经约定协议写回 core stem/blank；细节 DD-UI-03

---

## 8. upload / 资源（D-096 · 已定）

> **结论（2026-07-22）**：上传与资源 URL 解析**全部走宿主注入**——库不发 HTTP、不碰鉴权/OSS/CDN。① 上传 = **event-driven `@upload`**，库只强制 **`wjResourceUrl`**（库前缀字段，避免与业务 `url` 冲突）；② 展示 = **注入 `resolveResourceUrl(id)`**（存 id、展示时解析）。

### 8.2 上传契约（event-driven）

```ts
// 库内出题组件：用户选文件 → emit('upload', req)，控制权交宿主
interface UploadRequest {
  file: File
  scene: 'image' | 'audio' | 'video' | 'resource'  // 对应现状 4 种上传组件
  onProgress: (percent: number) => void   // 库提供，宿主上传时回调 → 库更新进度条
  resolve: (result: { wjResourceUrl: string; [k: string]: any }) => void  // 成功
  reject: (error: Error) => void           // 失败
}
```

```vue
<!-- 宿主接住，用自己的 axios/OSS/鉴权 上传 -->
<SingleEdit @upload="onUpload" />
```

| 约束 | 说明 |
|---|---|
| 库**只强制 `wjResourceUrl`** | `resolve({ wjResourceUrl })` 必须有此字段（库前缀，避免与业务回传的 `url` 等字段冲突）；其余字段（id/size/width/业务自己的 url…）业务任意扩展，库**原样存入题目 JSON、互不干扰** |
| 库**不发 HTTP / 不碰鉴权** | 上传实现、header、OSS 100% 在宿主 |
| **进度** | `onProgress` 由库传出，宿主调用它驱动库的进度 UI |
| **scene** | 库告诉宿主场景，宿主据此选上传策略/校验 |

### 8.3 资源 URL 解析（注入）


```ts
// 宿主通过 createPaper options / ui props 注入
interface ResourceResolver {
  resolveResourceUrl: (id: string) => Promise<string> | string
}
```

- 库渲染图片/音视频/资源时用 `resolveResourceUrl(id)` 拿真实地址，**不知道 OSS/CDN 细节**。
- 归属：解析器是**展示面**依赖，ui 题型组件 / shell 通过 props 或 inject 获取；core 侧若需要（如导出）也可经 adapter 注入。

> **命名说明**：上传强制字段是 **`wjResourceUrl`**（库私有，见 §8.2）；本节及 §8.4 行文里的"URL / 地址"是资源地址这一**概念**，非字段名。

### 8.4 边界

- 库出：选文件 UI、进度/结果展示、拿到 url 写回题目数据、渲染时解析 url。
- 宿主出：HTTP 上传、鉴权、OSS 直传、响应解析、id↔url 映射、CDN。
- 细节签名（事件名是否 kebab、resolver 注入点）→ DD-UI-04。

---

## 9. 公开导出（契约 v0）

### 9.1 安装后的发布包根目录

```text
package root/
├── package.json
├── index.js
├── index.js.map
├── index.d.ts
├── shell.js
├── shell.js.map
├── shell.d.ts
├── questions/<type>/
│   ├── index.js
│   ├── index.js.map
│   ├── index.d.ts
│   ├── Edit.vue
│   ├── Answer.vue
│   └── Coding.vue
├── internal/
│   ├── vue-compat/*.js
│   └── bindings/**/*.js
├── types/
├── style.css
└── style.css.map
```

- 构建仍使用未提交的 `dist/` 暂存上述结构，但完整门禁从空目录生成并通过 `npm pack ./dist` 发布，因此安装后没有额外 `dist/` 层；tarball 和临时消费者同样不提交。
- `.vue` 模板保留，由宿主 Vue compiler 编译；SFC 只包含 `<template>` 和 ES2015 目标的普通 `<script>`，不含 `<style>` / `<style scoped>` / `<style lang="less">`，也不在 script 中导入 CSS 或预处理器文件。
- internal bindings/controllers 和兼容辅助层中的 TypeScript 在包内预编译为 ESM + ES2015；公共入口同时发布 `.d.ts`。
- 作者态样式集中在 `src/styles/`，由构建统一生成唯一的包根 `style.css` 与 `style.css.map`；宿主通过 `wj-ui/style.css` 显式引入一次。
- 不额外维护 Vue 2 / Vue 3 两套 render-function 组件产物。
- JavaScript 只发布 ESM + ES2015 `.js`，不发布 CJS/UMD/IIFE；不承诺 IE，不注入全局 polyfill，也不继承业务宿主的 browserslist。外置 `.js.map` / `.css.map` 包含 `sourcesContent`、使用有效相对源路径且不泄露本机绝对路径，不发布 `.d.ts.map`。SFC 模板 sourcemap 由宿主编译链生成。

### 9.2 显式 exports 白名单

- 根入口只导出稳定的顶层编排组件和公共类型；当前 Coding 面的宿主入口是 `CodingPaper`。
- `CodingPage`、internal bindings、vue-compat 和题型分派表是包内实现，不从根入口导出。
- 固定 17 题型逐项声明 `wj-ui/questions/<type>` 子路径，各自导出本题型 Edit、Answer、Coding 组件和公共 props/types；根入口不聚合全部题型。
- `wj-ui/shell` 导出可选壳组件；`wj-ui/richtext` 保留既定富文本入口；`wj-ui/style.css` 导出预编译样式。
- 不公开 `wj-ui/src/*`、通配符目录或其他未列入 exports 的物理路径。
- 源码侧只维护一份显式公共入口清单，由构建生成发布包 `package.json#exports` 并校验每个入口的 JavaScript、声明和实体文件。webpack4 使用 `main` / `module` / `types` 与实体子路径，现代工具使用 exports。
- exports 逐项列出根、题型、shell、richtext 和 CSS，不用通配符或 `require` 条件；根 `main/module` 指向同一 ESM，types 和每个实体子目录指向对应 `.d.ts` / `index.js`。包内 JS、SFC script 和声明相对 import 使用 `.js` 扩展名。
- 组件值使用不绑定 `VueConstructor` / `DefineComponent` 的最小结构声明；公共 Schema、props、events、slots、commands 和 ref 接口独立导出，不发布全局 `*.vue` shim。内部实体虽可能被 webpack4 深导入，但不属于公共 API。

### 9.3 peerDependencies 与验证

- `vue` 与 `wj-core` 均为 peerDependencies，不打包进 `wj-ui`；Vue 范围覆盖 2.6、2.7 和 3，core 使用与实际版本匹配的语义化范围。
- 两个 peer 均为必需且只声明实际验证区间；Core 下界随 UI 真正使用的契约调整。缺失和错误版本必须由隔离消费者门禁识别。
- 不依赖 `vue-demi` 或 `@vue/composition-api`。
- dependencies 仅放真实运行时依赖，devDependencies 不得被发布代码引用，当前不使用 optionalDependencies；构建默认 externalize peer 与普通依赖，显式 allowlist 才允许内联且不得双重声明。
- 日常可用 `yalc` 联调，但 `.yalc` 和本地依赖路径不提交；正式跨包门禁把真实 Core tarball 无写回地注入临时 UI 副本，UI 的测试、类型检查和构建只消费该打包产物，不穿透 sibling 源码。
- 发布包使用 `"type": "module"`，`main` / `module` 指向同一 ESM 根入口，`sideEffects` 只列 `./style.css`；registry 未接入时源码和 dist 清单均 `private: true` 且无占位 `publishConfig`。发布包不含 scripts/devDependencies，也不伪造未知 repository 或开发期 Node engines。
- `npm run verify` 从空目录构建，以 `npm pack --json` 校验实际清单，再验证 exports、声明、唯一显式样式入口、无 SFC 隐式样式、ES2015、sourcemap 和隔离安装。
- 门禁同时检查实际模块图、`npm ls --all`、最低/当前 TypeScript 声明解析、Node ESM 入口、webpack4 实体路径和不支持 require；不得有未声明/dev 运行时依赖、Vue/Core 内联或重复。
- Vue 2.6/2.7/3 fixture 各有独立 manifest、工具链 lockfile、安装目录和 node_modules，不使用 workspace 提升。实际 Core/UI tarball 通过 Step 1 正式设计定义的不回写临时安装状态消费并核对解析版本；Step 1 做包级接缝，Step 5 加入单选真实组件，Step 7 随题型扩充。
- 开发 Node 24 不写入发布 engines。工程命令使用跨平台 Node 编排和受控临时目录，不依赖特定 shell、symlink 或管理员权限；fixture 不继承具体业务宿主的旧浏览器目标。
- manifest 与 lockfile 必须一致；依赖变更记录分类、必要性、体积、许可证和替代方案，并从实际安装图、tarball 运行时图和 bundle 模块图生成依赖/许可证清单。在线漏洞与公司许可证规则按真实条件启用，不在离线 Step 1 中伪造扫描通过。
- 正式发布从实际 UI tarball 保存公共 API 基线，覆盖导出、声明、props/events/slots/ref、公开 CSS 入口/变量和 peer 范围；静态差异、行为契约测试与 Changeset 共同校验 SemVer。内部 DOM/class 和仅物理可访问的文件不自动成为公共 API。
- 包内 README 说明 Vue/Core peer、ESM-only、宿主编译 SFC、公开子路径和显式引入 `style.css`，其导入路径由隔离消费者使用；CHANGELOG 由 Changesets 生成。许可证未获批时使用 `UNLICENSED`，未知 repository 或支持信息不写占位值。
- Step 1 只发布工程接缝所需的最小入口与 CSS 接缝，不创建虚假题型或组件。`verify` 必须非交互、有界、确定并安全清理；Step 1 验收和门禁变化时，以临时负向样本证明类型、产物、peer、消费者和发布保护错误能够失败。

---
