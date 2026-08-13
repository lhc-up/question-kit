# 跨阶段设计决策记录

> 日期：2026-07-28
>
> 状态：跨阶段事实与已确认决策字典；各阶段按需提取
>
> 主题：工程基建、Core、UI、Coding、富文本、题型扩面与宿主接入的已确认事实

## 0. 当前有效结论与阅读顺序

### 0.1 文档定位

- 本文是**正式详细设计之前的讨论与决策依据**，不是可直接实施的正式详细设计。
- 本文不是 Step 1 专属文档，不参与任何阶段的质量基线或门禁制定。各阶段只能按 `2026-07-30-refactor-stage-governance-design.md` 的模块归属提取与本阶段有关的结论。
- 本文及 §0 是供正式设计查询事实、约束、例外和取舍依据的“决策字典”，不是正式详细设计的既定章节格式；正式设计必须按目标、边界、模块、数据、接口、流程、异常和验收等正常设计结构独立组织。
- §0 只提供当前有效结论索引；第 1 节以后同时保留候选方案、修正过程和取舍原因。提炼时必须从 §0 回查最后一次已确认章节及后续评审补充，不能只扩写摘要，也不能把历史候选方案直接当作契约。
- 提炼必须完整保留输入输出、默认值、边界条件、执行顺序、状态变化、失败语义、原子性、公开/内部边界、兼容要求和验收标准，并建立“讨论来源 → 正式设计 → 测试/验收”的追踪关系；完成后双向核对“已确认结论无遗漏、正式设计无擅自新增”。
- 本文中的兼容矩阵、测试原则和业务验收结论是跨阶段统一事实，不直接成为任一阶段的质量基线或门禁清单；每个阶段只在自己的正式详细设计和测试设计中选取与当期范围有关的事实，并独立制定可执行的进入/退出门禁。
- 跨阶段架构与工程议题评审已按每 5 项一组完成：首组 CR-01、IM-01～IM-04 见 §65，第二组 IM-05～IM-09 见 §66，第三组 IM-10～IM-14 见 §67，第四组 IM-15～IM-19 见 §68，第五组 IM-20～IM-24 见 §69；25 项完整记录见 §70。后续独立评审发现见 §71。各阶段正式详细设计、测试设计、OpenSpec proposal 和代码实现均尚未开始。

### 0.2 Step 1：基建

- Step 1 只建立 `wj-core` / `wj-ui` 两个独立仓库的工程和质量基线；Coding 业务结论是后续详细设计输入，不进入 Step 1 实现范围。
- 两包独立 SemVer、Changesets、Release PR、CI、标签和发布流程，各自按自身变更独立演化。只有 UI 变更依赖尚未发布的新 Core 契约时，才先发布 Core，再更新并发布 UI；不设计跨仓原子发布或统一 Release PR。
- 两包只发布 ESM `.js`，不发布 CJS/UMD/IIFE。构建目录可以使用 `dist/`，但执行 `npm pack ./dist`，消费者安装后的包根不包含额外 `dist/` 层。
- 两包自行维护组件库兼容基线，不继承业务宿主的 browserslist：发布格式为 ESM，JavaScript 语法目标为 ES2015，不承诺 IE，也不内置或注入全局 polyfill。SFC `<script>` 与内部预编译 JavaScript 使用同一目标。
- 源码侧维护一份显式公共入口清单，由构建生成发布包 `package.json#exports`；webpack4 通过实体路径和 `main` / `module` / `types` 消费，现代工具通过 `exports` 消费。
- `wj-core` 标记 `sideEffects: false`；`wj-ui` 只把 `./style.css` 列为 side effect。发布外部 `.js.map` / `.css.map`，包含 `sourcesContent`，不发布 `.d.ts.map`。
- Node 24 是开发工具链而非消费者运行时契约：源码私有 manifest 可声明 Node 24 主版本范围，版本文件与 `packageManager` 锁定具体 Node/npm；发布 manifest 不携带开发期 engines。两仓初始基线相同，后续可分别验证并独立升级。
- `dist/`、tarball 和临时消费者均为未提交生成物；完整门禁从空构建目录开始，通过实际 pack 文件清单和禁止项检查排除陈旧、开发期或敏感文件。
- sourcemap 必须引用有效、包含 `sourcesContent`、只使用不泄露本机位置的相对源路径；当前不预设公共错误类或错误码，业务校验仍返回结构化 issue。
- Step 1 建立 Vue 2.6 + webpack4、Vue 2.7 + webpack4、Vue 3 + webpack5 三个各有独立 manifest、lockfile 和安装目录的消费 fixture；此阶段只做包级冒烟，首个真实垂直切片再加入题型 SFC 场景。
- 本地门禁脚本必须可在 Windows 与常规 Linux CI 运行，不依赖特定 shell、软链接、管理员权限或手写平台路径；复杂编排使用 Node 脚本和受控临时目录。
- Step 1 以“本地工程与质量基线完成，外部托管/发布接入待办”为完成口径：两仓本地 Git、测试、类型检查、lint、构建、`npm pack`、隔离安装、跨包消费和故障注入全部通过即可完成；不得表述为生产发布链路已经完成。
- 远程仓库、真实 CI、分支保护和私有 registry 当前不阻塞 Step 1。首次 push 前必须补齐并验证真实 CI 与仓库保护；首次正式发布前必须补齐 registry 鉴权、发布和拉取验证。未来 CI 只编排同一套本地 `npm run verify`。
- registry 不可用期间，`wj-core` / `wj-ui` 只是仓库名和临时 npm 基础名；源码与 `dist/package.json` 均保持 `private: true`，不伪造 `publishConfig`。最终 npm 标识在首次正式发布前确认并重新跑完整门禁。
- `wj-ui` 发布包继续把最终 Core 包声明为必需 peerDependency；本地和门禁不把 sibling、`.yalc` 或临时 tarball 路径写入提交的 manifest/lock。跨仓门禁先 `npm pack` Core，再把真实 tarball 无写回地注入 UI 临时验证副本；日常 `yalc` 内容不提交。
- Vue/Core peer 范围只能覆盖实际验证区间；构建默认 externalize peer 与普通运行时依赖，禁止未声明依赖、devDependency 运行时引用和 Vue/Core 重复打包。
- UI 公共 props/events/ref 类型保持框架无关，组件值不绑定 Vue 2 `VueConstructor` 或 Vue 3 `DefineComponent`；各公开子路径同时具备现代 exports 映射与 webpack4 可解析的实体 JS/声明路径。
- 私有阶段实际验证 Changesets 的版本/changelog 行为和发布前置保护，但不执行 publish/tag/release；首次正式发布由两个仓分别完成显式 onboarding。
- SFC 只包含 `<template>` 和普通 `<script>`，不包含或导入样式块；作者态样式集中在 `src/styles/`，统一预编译为唯一 `style.css`，由宿主显式引入一次。
- manifest 与 lockfile 必须一致并由 `npm ci` 复现；依赖新增/升级记录分类、必要性、体积、许可证和替代方案。许可证与漏洞在线规则按真实公司政策和外部条件启用，不虚构扫描结论。
- 正式发布以实际 tarball 生成公共 API 基线；静态契约差异、行为契约测试和 Changeset 共同约束 SemVer，首次公开发布前不伪造历史基线。
- `verify` 必须非交互、确定、有界并可安全清理；Step 1 验收及门禁实现变化时以临时负向样本证明各类门禁确实能够失败，不以自动重试掩盖首次失败。
- 两包分别发布真实消费者 README 与 CHANGELOG；未知法律、仓库和支持信息不写占位值，许可证未获批时诚实使用 `UNLICENSED`。
- Step 1 正式设计必须用架构约束矩阵逐项标注实现、自动验证、条件式后置或本阶段不适用；规划仓不跟踪两个独立代码仓，Step 1 不为测试制造虚假业务 API。

### 0.3 Step 2：Core（单选题）及后续扩面事实

- `paperJson` 与 `paperCodeJson` 都是完整试卷结构；后者只是在需要编码的位置多出字符串 `code`。选择哪一个字段属于宿主业务职责，core 和 ui 不感知字段名。
- 卷级入口一次只接收宿主选中的一个完整原始试卷载荷：`type PaperInput = string | Readonly<RawPaperSchema>`。字符串输入先反序列化一层，再进入固定 Adapter 管道。
- Core Adapter 是所有卷级入口的固定必经管道，不支持宿主注册、替换、插入或跳过 Adapter。已知题型字段演化由固定 Adapter 处理；未知题型递归过滤，不提供动态题型注册。
- 默认保留过滤后形成的空页；只有 Answer runtime 提供宿主显式调用且默认不执行的 `removeEmptyPages()`。
- `CodingPaper.setPaper(input)` 每次都初始化新卷面会话：工作副本同步归一化，成功后原子替换 Draft、清空校验状态并展示第一页；不自动校验。失败时首次保持 empty，换卷时完整保留旧状态。

### 0.4 Step 3 UI 内部模块：Coding Core 与校验

- 跨卷编排位于 `wj-core/src/core/coding/`；各题型静态编码字段、字段顺序和 `CodeRole` 位于 `wj-core/src/core/question/impl/<type>/coding.ts`。内部 `InternalCodeRef` 只存在于单次校验上下文，不进入 Schema。
- `generateCodes()` 从当前 Draft 的操作副本开始，以稳定 Schema 顺序用 `a1...aN` 覆盖整卷编码；`clearCodes()` 把所有编码字段覆盖为 `''`。两者同步原子提交，返回引用隔离的完整 `PaperSchema`，不发公共事件，也不自动校验；旧 ValidationState 重置为“未校验”。
- 编码先执行必填、格式、精确重复、前缀重复。合法首值占用，后续重复位置报错并用 `duplicateOf` 指向首次合法位置；首次位置不反向报错。
- 默认编码策略在各产品间通用：最大长度 30，只允许字母、数字和下划线；前缀重复长度默认 8。Core 保留算法、规则顺序、`CodeRole`、遍历和 issue 结构，调用方只可通过可选 `CodingPolicy` 调整策略参数。
- 默认格式路径只暴露 `maxLength`；自定义格式路径接收完整 `RegExp` 和必填错误文案，正则优先并忽略最大长度，Core 按整串匹配且拒绝有状态的 `g` / `y` 正则。必填仍是独立规则，先于格式执行。
- 前缀长度属于重复校验而非格式规则，通过 `duplicate.prefixLength` 暴露，必须是正安全整数。前缀规则保持现有非对称语义：两个值指定长度前缀相同、完整值不同，且至少一个字段角色为 `prefix-exclusive` 时，后出现的位置报错；精确重复优先。
- 编码 Excel 模板导出和批量导入必须保留。Core 只处理八列结构化行的生成、校验、匹配和全量替换；文件读取、XLSX 生成和下载由 UI/宿主负责。导入是全量替换：缺少题目或字段就清空，未知题目 ID 忽略，结构错误不产生部分提交；编码内容是否合法仍由独立校验处理。
- `CodingIssue.paths` 与 `duplicateOf.path` 都相对各自 `questionId` 的规范 QuestionSchema，数组下标从 0 开始并落到具体 code 字符串；整卷 issue 顺序由 Schema 顺序、嵌套深度优先、题型字段顺序和同字段规则优先级确定。

### 0.5 Step 3 UI 内部模块：Coding UI 与交互

- 每个公开 `wj-ui/questions/<type>` 继续导出 Edit、Answer、Coding；因此 `Coding.vue` 的 props 与 `change(nextQuestionSchema)` 是公共组件契约。CodingPage 的逐层传播、题型映射和 DOM 定位协议仍为包内实现；CodingPaper 不提供公共 change 事件。
- 题型输入通过同步 change 链更新 CodingPaper Draft，并在同一调用栈完成整卷校验，不使用 debounce。
- `validate(): CodingValidationResult<PaperCodingIssue>` 完全同步：更新 ValidationState 并返回全部错误，不翻页、不滚动。
- `revealFirstIssue(result): Promise<void>` 是独立异步 UI 命令：按结果中的第一条 issue 切页，等待一次 Vue `nextTick`，再在当前 CodingPage DOM 子树内按 `questionId` 滚动到题目根节点；不聚焦输入框。宿主可以不调用。
- 宿主通过 ref 主动翻页，并用 `blockPageChangeOnError` 选择是否启用当前页错误门禁。`pages: []` 合法且不渲染任何 CodingPage；校验结果为有效空列表，定位命令无操作。
- admin 现有编码模板保持兼容：文件名为“试卷名称+编码手册.xlsx”，工作表为 `Sheet1`，首表八列依次为“题号、变量名、题型、题干、选项或子题、题目ID、编码ID、编码顺序”；只把“变量名”作为新编码，使用“题目ID + 编码ID/编码顺序”定位。支持 `.xls/.xlsx`、5 MB 上限和下载当前卷已有编码后再编辑导入的工作流。

### 0.6 跨阶段文档与实施治理

- `00-重构进度.md` 只记录项目级阶段、里程碑、项目阻塞、下一步和活动任务文档入口，不记录 API 细节、问题数量或会话停点。
- 单项任务的设计、问题、精确进度和交接统一记录在 `docs/plans/` 的任务文档中；任务完成后归档，并向总进度只回写关键里程碑。
- 活跃流程文档统一使用“固定 Adapter 管道”；归档历史不改写，仅在会误导当前实现时标注已被后续结论替代。
- 正式详细设计不沿用讨论记录的章节形态；讨论记录只补充真相细节和决策来源。提炼时按正常详细设计结构重组，并以追踪矩阵和双向核对证明无损。

### 0.7 主要被替代结论

| 历史位置 | 已被替代的口径 | 当前依据 |
|---|---|---|
| C-008、早期发布目录 | ESM + CJS、安装包内保留 `dist/` | §0.2 |
| 第 42、45、55 节早期版本 | 宿主传 `{ paperJson, paperCodeJson? }` 或已归一化 PaperSchema | §0.3 |
| 第 46 节未定义项 | generate/clear 后保留或自动产生校验结果 | §0.4 |
| 第 48～50 节 | `validate()` 返回 Promise 并自动切页、滚动 | §0.5 |
| 第 23、42、45 节“外部完整 PaperSchema 取代编码字段导入” | `setPaper()` 仍负责整卷换卷；但 admin 八列 Excel 编码导入作为独立全量替换能力保留 | §0.4、§0.5、§65 IM-01 |
| 多处 `question/<type>/coding.ts` 简写 | coding 文件位于 core 顶层 question 目录 | §0.4；实际路径为 `core/question/impl/<type>/coding.ts` |
| 第 51～52 节“包内 change”泛称 | Coding.vue 的 change 也属于包内私有协议 | §0.5；公开 Coding.vue 的 props/change 是公共契约 |

## 1. 历史讨论起点：文档治理

- 本文实时保存 Step 1 详细设计的讨论过程、候选方案、取舍理由、已确认结论和待决问题。
- 每项结论确认后立即记录，避免只存在于对话上下文。
- 讨论中的候选内容不自动成为最终约束；只有标记为“已确认”的结论才进入最终详细设计。
- 全部设计章节确认后，将最终详细设计写入 `docs/plans/`，核对结论与待决项无遗漏，再把本文移入 `docs/archive/`。
- 最终详细设计是后续测试设计、追踪矩阵和 OpenSpec change 的上游真源；归档后的本文只解释方案演进和取舍原因。

## 2. 历史讨论起点：已冻结的上游输入

- `wj-core` 与 `wj-ui` 是两个独立工程，分别拥有独立 Git、测试、构建、版本、CI 和发布流程。
- `wj-ui` 可以依赖 `wj-core`；`wj-core` 不得反向依赖 `wj-ui`、Vue 或 DOM。
- `wj-core` 使用 Rollup 构建 JavaScript、使用 tsc 做类型检查与声明输出；`wj-ui` 发布 SFC 源码并预编译样式，由宿主编译 Vue 源码。
- `wj-ui` 兼容 Vue 2.6、Vue 2.7 和 Vue 3；现有三个宿主均为 Vue 2.6 + webpack4。
- 目标实现未来位于根目录独立工程；`sources/wj-core` 只读参考。
- 三个现有宿主均使用 npm 和 `package-lock.json`；当前没有可复用 CI，也没有私有 npm registry。
- Step 1 只建立双仓工程与质量基线，不实现题型业务；单选题垂直切片属于 Step 2。

## 3. 首轮已确认结论（后续修订见 §0）

### C-001 私有 registry 不作为 Step 1 完成的硬门槛

**状态**：已确认

**结论**：

- Step 1 必须通过 `npm pack`、临时目录安装和跨包消费验证发布产物。
- 在运维尚未提供 registry 地址和凭证时，Step 1 可以完成，不因外部依赖阻塞工程与质量基线。
- 真实 registry 的鉴权、推送和拉取验证作为条件式门禁：外部条件具备后补齐，并在进入依赖真实包分发的阶段前完成。
- 设计必须让本地 tarball 验证与真实 registry 验证复用同一发布产物，禁止两套不同构建路径。

**理由**：发布产物的结构、可安装性、导出和依赖关系可以离线验证；registry 可用性属于外部运维依赖，不应掩盖或阻塞库本身的工程正确性。

### C-002 仓库先本地独立初始化，远端托管后置

**状态**：已确认

**结论**：

- `wj-core` 与 `wj-ui` 分别初始化为独立的本地 Git 仓库。
- 当前阶段不配置远程地址、不 push，也不绑定具体 CI 平台。
- 最终接入公司的代码仓库；远程地址、分支保护、合并策略和公司 CI 配置在平台信息具备后补齐。
- 两仓的质量命令和门禁逻辑必须保持平台无关，后续 CI 只编排这些统一命令，不在流水线中另写一套验证逻辑。

**理由**：当前可以先验证仓库结构和本地工程闭环；公司平台尚未接入，不应凭空绑定 GitLab、GitHub 或其他实现。

### C-003 本地联调使用 yalc，发布产物使用 npm pack 验证

**状态**：已确认

**结论**：

- 跨仓和宿主日常本地联调统一使用 `yalc`，不使用 `npm link` 作为标准路径。
- 发布产物验收使用 `npm pack`，并在隔离的临时消费者中执行安装、导入、构建和依赖检查。
- `yalc` 发布内容和 `npm pack` tarball 必须来自相同的 package 文件清单、构建步骤和导出定义。
- `yalc` 成功不能替代 `npm pack` 验收；正式发布前仍以 tarball/registry 安装结果为准。
- `wj-ui` 的跨仓验证先打包 Core，再把该 tarball 安装到 UI 的临时验证副本；不得把 sibling、`.yalc` 或临时 tarball 路径提交到 UI 的 `package.json` / `package-lock.json`。测试、类型检查和构建都针对真实 Core 包产物。
- 最终发布目标是公司的 npm 私有源；当前阶段不执行真实 publish。

**理由**：`yalc` 避免 Windows 软链接、webpack `resolve.symlinks` 和双 Vue 实例风险，适合快速联调；`npm pack` 更接近正式 registry 消费方式，适合作为发布产物门禁。

### C-004 无远端期间以本地统一门禁暂代真实 CI

**状态**：已确认

**结论**：

- 当前无远端期间，允许以平台无关的本地统一门禁暂时代替真实 CI，不阻塞 Step 2 本地开发。
- 本地门禁必须覆盖行为测试、类型检查、Lint、构建、打包、隔离安装和故障注入，任一环节失败均视为门禁失败。
- 实际 CI 只负责调用同一套本地命令，不得另建一套检查逻辑。
- 首次 push 到公司代码仓库前，必须补齐实际 CI 配置并验证失败能够阻止通过。

**理由**：当前缺少远端平台，无法真实运行 CI；先建立可复现的本地门禁既能保护开发质量，也能让未来 CI 成为薄编排层。

### C-005 test 与 verify 分层

**状态**：已确认

**结论**：

- `npm test` 只运行非 watch 的行为测试，作为日常 TDD 和测试门禁入口。
- `npm run test:watch` 提供开发期持续测试反馈，不作为自动化门禁命令。
- `npm run verify` 是完整质量门禁，聚合行为测试、类型检查、Lint、构建、`npm pack`、隔离安装及本阶段要求的其他静态/产物验证。
- 本地提交前门禁和未来 CI 都调用 `npm run verify`；各子命令仍可独立运行以缩短开发反馈周期。

**理由**：测试是门禁核心，但无法覆盖类型、构建和发布产物错误；分层既保持 `npm test` 的常规语义和 TDD 速度，也提供单一完整验收入口。

### C-006 库开发工具链采用 Node 24 LTS

**状态**：已确认

**结论**：

- `wj-core` 与 `wj-ui` 初始化时的开发、测试、构建和未来 CI 均采用 Node 24 LTS；这是开发工具链基线，不是消费者运行时契约。
- 初始化时选择具体 Node 24 LTS 补丁版本写入版本文件，以 `packageManager` 锁定具体 npm 版本；源码私有 manifest 可用 `engines.node: ">=24 <25"` 提示开发环境。
- 构建生成的发布 manifest 不写 Node/npm engines，避免仅因开发工具版本阻止宿主安装；消费者兼容由 ESM + ES2015 产物和隔离 fixture 证明。
- 两仓初始化时版本一致，但后续开发工具链可以独立升级；升级仓必须通过本仓完整 `verify`，跨包验证继续消费 tarball，不要求另一个仓同步升级。
- 库开发工具链使用 Node 24 不要求现有 webpack4 宿主升级；宿主构建兼容在 Step 2 使用各宿主实际 Node 环境单独验证。

**理由**：Node 24 的官方支持期长于 Node 22，适合新建长期维护工程；将库开发环境与宿主构建环境分开，可避免工具链选择隐式扩大业务改造范围。

### C-007 两仓统一使用 npm 管理依赖

**状态**：已确认

**结论**：

- `wj-core` 与 `wj-ui` 统一使用 npm，不引入 pnpm 或 yarn。
- 两仓都提交 `package-lock.json`，本地依赖调整使用 `npm install`，可复现安装和未来 CI 使用 `npm ci`。
- `packageManager` 锁定工程初始化时选定的具体 npm 版本，并与 Node 24 版本基线配套维护。
- `yalc` 只负责本地包分发和跨仓/宿主联调，不替代 npm 的依赖解析、锁定和安装职责。
- UI 的提交锁文件只锁定可从常规依赖源复现的开发依赖，不记录本机 Core 路径；Core 包由统一 bootstrap/verify 命令显式注入，开发者不手工修改依赖文件。

**理由**：三个现有宿主均使用 npm 和 `package-lock.json`；保持一致可减少接入差异，同时满足锁文件复现和 `npm pack` 发布产物验证。

### C-008 core 使用 Rollup + tsc，替换 tsup

**状态**：已确认；涉及上游架构修订

**结论**：

- `wj-core` 使用 Rollup 构建 JavaScript 产物，输出 ESM、CJS 和 sourcemap。
- tsc 独立负责源码类型检查和声明文件输出；构建成功不得掩盖 TypeScript 错误。
- 完整门禁使用 publint、类型解析检查和隔离安装验证 package exports、JavaScript 入口及声明文件。
- 新工程不引入 tsup 或 tsdown。

**变更原因**：上游 D-011 指定的 tsup 官方仓库已声明停止积极维护；新工程从第一天依赖停止维护的构建工具不符合长期维护目标。tsdown 虽是官方推荐继任者，但当前仍处于 0.x，且存在声明与产物稳定性风险。

**影响范围**：

- 只改变 `wj-core` 的开发期构建工具和配置，不改变 core 的框架无关、零 DOM、预编译边界。
- 不改变 npm 包名、公开 API、ESM/CJS 消费目标或 `wj-ui -> wj-core` 依赖方向。
- Step 1 的构建、类型声明和发布产物测试需要按 Rollup + tsc 拆分职责。

**迁移方式**：当前目标工程尚未创建，无已有实现或发布版本需要迁移；直接以 Rollup + tsc 初始化，并同步主线 `00/02/03` 文档。

## 4. 历史停点（已关闭）

- 原 Q-010、Q-004～Q-008 均已确认，结论见第 58～64 节。
- 当前议题包已清零；下一步是整理正式详细设计，并评估第 60 节结论对冻结契约的影响。
- 未获得用户明确指令前，不修改任何已冻结契约文档。

## 5. 历史讨论原文

### 2026-07-28

- 确认设计过程必须持续记录；最终设计落盘后归档讨论记录。
- 确认私有 registry 不作为 Step 1 完成的硬门槛，采用本地发布产物验证作为基础门禁。
- 确认两个目标仓先在本地分别初始化 Git，当前不配置远程地址或 push，最终托管到公司代码仓库。
- 确认本地联调使用 `yalc`，发布产物使用 `npm pack` 验证，最终发布到公司 npm 私有源。
- 确认无远端期间以平台无关的本地统一门禁暂代真实 CI；首次 push 前补齐并验收公司 CI。
- 确认命令分层：`npm test` 运行行为测试，`npm run verify` 聚合全部质量检查。
- 确认库开发工具链采用 Node 24 LTS；初始化时锁定具体 Node/npm 版本，宿主实际 Node 兼容另行验证。
- 确认两个新仓统一使用 npm，提交 `package-lock.json`，可复现安装使用 `npm ci`。
- 工具核对发现：tsup 官方仓库已标注停止积极维护并推荐 tsdown。该事项与上游 D-011 冲突，已暂停 core 构建工具定稿，等待逐项确认。
- 确认按推荐方案修订 D-011：core 改用 Rollup 构建 JavaScript、tsc 做类型检查和声明输出，并增加发布产物验证。
- 测试工具核对发现：当前 Vitest 依赖现代 Vite；官方 `@vitejs/plugin-vue2` 只支持 Vue 2.7 且已停止积极维护，Vue 2.6 对应的 `vite-plugin-vue2` 也已结束维护。因此不能把“三版本兼容”简化成一个现代 Vitest 依赖环境。
- 测试候选 A（推荐）：两仓单元测试统一 Vitest；ui 主单元环境使用 Vue 3 + Vue Test Utils 2；Vue 2.6/2.7 使用隔离的真实 webpack 消费 fixture，并以浏览器烟测验证编译、挂载和响应式。
- 测试候选 B：只在 Vue 3 + Vitest 做 ui 单测，把 Vue 2.6/2.7 全部推迟到 Step 2；配置少，但 Step 1 基线无法提前暴露兼容测试接缝问题。
- 测试候选 C：Jest + vue-jest 分别维护 Vue 2/3 transformer；表面统一 runner，但引入两代旧 transformer 和双套配置，长期维护成本最高。
- 讨论顺序修正：测试 runner 选择暂停。先确认 `wj-ui` 工程化、发布形态和 Vue 2/3 兼容边界，再反推测试工具与 fixture。
- 宿主构建事实：eachina、admin、answer 都没有 TypeScript loader 或 `@babel/preset-typescript`，webpack resolve extensions 也不含 `.ts`；eachina/answer 的 JavaScript Babel 规则默认排除 `node_modules`。因此当前宿主不能直接消费带 `<script lang=ts>` 的原始 SFC 包。
- 兼容边界事实：`vue-demi` 只能桥接运行时 Composition API 导入，不能自动解决 Vue 2/3 的模板语法、SFC 编译器、VNode、插槽、`v-model` 和事件语义差异。
- 由此需要重审 D-011 的“wj-ui SFC + TS 发未编译源码”口径：是让所有宿主增加 TS 编译链，还是在包内把 TS 脚本预处理为 JS 后仅把模板留给宿主编译，或改为 Vue2/Vue3 双产物。
- 否决上一版“单源码 + 半编译 SFC + vue-demi”推荐：用户指出 vue-demi 与 `@vue/composition-api` 的维护风险。官方资料确认 vue-demi 已明确“不应再用于新项目且未来会弃用”，`@vue/composition-api` 已在 2022 年底 EOL；二者不得作为新库核心依赖。
- 新候选 A（推荐）：单套兼容 SFC，组件壳只使用 Vue 2.6 与 Vue 3 共同支持的 Options API/模板子集；导出普通组件 options 对象，不依赖 `defineComponent`、`setup`、vue-demi 或 composition-api。复杂状态和行为下沉到框架无关的 TypeScript binding/controller，视图层用“替换完整 viewState 快照”兼容 Vue 2 响应式限制。
- 新候选 B：共享框架无关 binding/controller、样式和契约，分别维护 Vue2 与 Vue3 两套薄组件入口；不依赖桥接库，但需要双模板、双导出和双测试矩阵。
- 新候选 C：Phase 0 只实现 Vue 2.6，Vue 3 以后重写；短期最简单，但违反已冻结的 Vue 2.6/2.7/3 兼容目标，并把风险推迟到题型扩面之后。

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

本节修订了第 42、45 节中“宿主传入完整、已归一化 PaperSchema”的早期结论。用户已于 2026-07-29 明确授权修改冻结契约，相关边界已同步到 `docs/02-重构决策.md`、`docs/03-架构设计.md`、`docs/03-架构设计-core.md` 和 `docs/03-架构设计-ui.md`。本节目标现已成为生效的冻结契约。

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

本节修正了讨论开始时“发布未编译 SFC + TS”的不准确表述：保留的是模板源码，不是让宿主编译 TypeScript。用户随后明确授权同步冻结契约；旧的“发未编译 SFC + TS”及 Vue 2.6 Composition API peer 描述已修订到 `docs/02-重构决策.md`、`docs/03-架构设计.md` 和 `docs/03-架构设计-ui.md`，`docs/03-架构设计-core.md` 不受此次变更影响。

当前结论状态：用户确认采用单套混合发布物，不发布第二套 render-function 组件产物；根入口保持精简，题型、shell 和 CSS 使用显式子路径。

## 61. test/build/typecheck/lint/format 工具矩阵（已确认）

### 61.1 测试与兼容验证

- `wj-core` 使用 Vitest 执行单元测试和公共契约测试。
- `wj-ui` 的主要单元测试环境采用 Vue 3 + Vitest + Vue Test Utils 2，完整题型行为测试只维护这一套。
- Vue 2.6、Vue 2.7、Vue 3 分别建立隔离的 webpack 消费者 fixture；使用 Playwright 在真实浏览器中验证 SFC 编译、挂载、基础 change、issues 更新以及 CodingPaper 主流程。
- 三个 fixture 各自维护独立 `package.json`、`package-lock.json` 和安装目录，不使用 workspace 提升或共享 `node_modules`；Vue、compiler、vue-loader、webpack 及相关 loader 锁定各自具体兼容版本，Vue 2 的 runtime 与 template compiler 严格同版本。
- fixture 只安装实际 Core/UI tarball，不配置源码 alias、sibling、yalc 或其他本地穿透路径；完整门禁以 `npm ci` 干净安装并核对实际解析版本。
- Step 1 只验证当期已有包入口、peer、CSS 和构建接缝，不发布虚假占位组件；首个真实题型从 Step 2 加入三版本 SFC 场景，后续阶段只扩充各自已实现范围。
- 不强行让三代 Vue 共用一套 Vue Test Utils 组件测试：VTU v1 面向 Vue 2，VTU v2 面向 Vue 3；官方 Vue 2 Vite 插件只覆盖 Vue 2.7，不能代替 Vue 2.6 的真实 webpack 消费验证。

### 61.2 构建、类型、静态检查与格式化

- `wj-core` 延续已确认的 Rollup 构建 JavaScript、tsc 类型检查和声明输出。
- `wj-ui` 构建负责预编译 internal TypeScript、复制普通 JavaScript SFC 模板、生成公共声明并预编译 `style.css`；不生成第二套组件 render bundle。
- `wj-ui` 的 TypeScript 模块和公开声明由 tsc 检查；SFC 模板兼容性由 ESLint 与三套真实消费者编译共同覆盖，不假定一个 Vue 专用类型工具能够同时准确覆盖 Vue 2.6 和 Vue 3。
- Core 声明不得引用 Vue/DOM/UI 类型；UI 声明不得引用任一代 Vue 的专属类型导出。正式设计选择最低 TypeScript 声明语法版本，并同时用该版本与当前开发版本解析 tarball 的所有公开入口；不使用 `typesVersions` 伪装 Vue 版本分流。
- JavaScript、TypeScript 与 Vue 文件使用 ESLint、typescript-eslint、eslint-plugin-vue；CSS 使用 Stylelint；格式化统一使用 Prettier。
- `npm test` 保持主环境快速反馈；`npm run verify` 统一执行测试、三版本兼容矩阵、类型检查、lint、构建、publint、类型解析和隔离安装/产物验证。
- `verify` 从空的受控构建目录开始，生成发布 manifest 后以 `npm pack --json` 校验实际文件清单、允许项和禁止项，再对 tarball 执行 exports、声明、依赖、语法、sourcemap 和隔离消费验证；不要求两次 tarball 字节哈希相同。
- 依赖门禁检查实际模块图和 `npm ls --all`：无未声明依赖、无 devDependency 运行时引用、Vue/Core 未打包或重复；缺失 peer、错误 Vue/Core 版本必须被识别。入口门禁分别验证 Node ESM/现代 exports、TypeScript 声明和 webpack4 实体子路径，并确认 `require()` 不受支持。
- `dist/`、`.tgz`、fixture 安装目录和临时消费者均不提交。非简单命令编排使用跨平台 Node 脚本；路径、临时目录、子进程退出码和失败清理不得依赖 Bash、PowerShell、symlink 或管理员权限。
- 工程初始化时锁定当时选定的具体工具版本；本节固定职责矩阵，不在设计文档中提前冻结每个工具的补丁版本。

当前结论状态：用户确认采用 Vitest 主测试集、Vue 3 主组件环境和三套 webpack + Playwright 消费 fixture，并由统一 `npm run verify` 收口全部门禁。

## 62. 独立 SemVer、Changesets 与 Release PR（已确认）

- `wj-core` 与 `wj-ui` 分别维护独立的 SemVer 版本、Changesets、Release PR、发布流水线、tag 和 release；只影响一个包时不触发另一个包。
- 修改公共 API、可观察行为或发布产物的 PR 必须包含 Changeset，并明确受影响包及 `patch`、`minor` 或 `major`。
- 仅修改测试、文档或不影响发布产物的内部实现时不要求发版，也不创建无意义 Changeset。
- 每个仓的普通 PR 合并到各自主分支后，只维护该仓更新版本与 changelog 的 Release PR；普通代码合并不直接发布。
- 只有 Release PR 合并才触发正式发布流程。`wj-ui` 对 `wj-core` 的 peer 范围随实际依赖契约更新，不要求两个包锁步发版。
- UI 自身交互、样式或其他不依赖新 Core 契约的变化独立发布。只有 UI 需要尚未发布的新 Core 能力时，才分两阶段先完成 Core 发布，再在 UI 仓更新 peer 范围、验证并发布；不建立跨仓统一 Release PR、tag 或事务。
- 修改冻结契约仍必须先取得用户明确授权；版本级别由对已发布消费者的兼容影响决定，不能只因文档被标记为“冻结”就机械提升 major。
- peer 范围扩大且已有验证时通常是 patch；提高最低版本或删除支持范围按消费者破坏程度定级。Core 发布本身不迫使 UI 发版，只有 UI 契约或已验证范围变化时才发布 UI。
- 私有阶段在临时仓库副本运行合成 Changeset，验证只更新本仓版本/changelog、无变更时无空版本，并且不发生 publish/tag/远程操作；测试 changeset 与生成结果不提交正式仓库。

当前结论状态：用户确认两包独立版本、Changesets 记录发布级变更，并以 Release PR 合并作为唯一常规发布触发点。

## 63. 私有 registry、CI 凭据与发布失败策略（已确认）

- registry 地址未知期间，源码和构建后的包清单均设置 `private: true`，不写占位 `publishConfig`，以 `npm pack` 验证但由 npm 阻止真实 publish。
- 发布命令在 `private: true` 时必须在网络操作前失败；移除 `private` 后，若最终包名、准确 registry、CI 身份或目标源校验缺失，也必须失败。
- 首次正式发布前确认最终 npm 包名和准确的私有 registry；随后在发布产物中移除 `private`、写入 `publishConfig.registry`，并以自动检查防止误发布到公共源或其他仓库。
- 发布凭据只存放在 CI 的受保护 Secret 中，并使用最小发布权限；代码仓、锁文件、tarball、缓存和日志均不得包含 token。
- CI 仅在发布任务运行期间生成认证配置，任务结束后清理；开发者本机凭据不是正式发布链路的一部分。
- 每个仓的 Release PR 合并后分别执行该仓完整 `npm run verify` 和发布产物检查，再发布本仓包；成功后在本仓创建 tag/release。
- 本仓发布失败时立即停止；不自动 unpublish 已成功版本，也不覆盖 registry 中已经存在的同版本产物。修复凭据、网络或 registry 状态后重跑本仓同版本发布。
- 跨包变更中 Core 已成功发布而 UI 失败时保留 Core；只在 UI 仓修复和重跑。两个仓通过关联 issue、变更编号或 release note 追踪同一业务变更，不伪装成一次发布事务。
- 私有 registry 和公司 CI 当前尚未接入；Step 1 先用 `npm pack`、隔离安装和本地 `verify` 验证同一产物边界，不伪造线上发布成功。
- 私有阶段版本只需合法并可支撑 tarball/依赖验证，不提前宣称首发版本。Release PR 自动创建和远程触发在首次 push 前实测；首发版本、最终标识、peer、registry、拉取验证和 tag/release 由每个仓分别完成 onboarding。

当前结论状态：用户确认由 CI 独占最小权限凭据；两个仓分别验证、发布和创建 tag/release。发布失败保留已成功版本并在失败仓续发，不等待或伪造跨仓“全部成功”事务。

## 64. 仓库保护、PR 门禁与 TDD 证据（已确认）

- `main` 禁止直接推送和强制推送；常规修改必须通过 PR，并通过必需状态检查。
- `npm run verify` 是必需检查，覆盖测试、类型检查、lint、构建、产物检查和 Vue 2.6/2.7/3 消费兼容矩阵。
- 会影响公共行为或发布产物的 PR 必须通过 Changeset 检查；不需要 Changeset 时应能明确归入测试、文档或内部变更。
- 涉及冻结契约文件的 PR 必须由指定负责人批准。CI 全绿只证明技术门禁通过，不能替代用户对冻结契约修改的明确授权。
- 新功能必须增加对应测试；缺陷修复必须增加能够复现原问题的回归测试。PR 描述说明“修改内容”和“哪些测试证明该行为”。
- 不强制把红灯、绿灯保留为两个独立提交，也不以提交形状代替测试证据；squash、测试重构或整理提交不得影响验收。
- 管理员紧急绕过只能作为例外，并保留可审计记录，不能成为日常开发路径。

当前结论状态：用户确认采用结果可验证的 TDD/PR 门禁，不强制形式化红绿提交历史；冻结契约继续执行“可质疑、未经明确指令不得修改”的治理规则。

## 65. 跨阶段架构与工程议题评审：第 1 组（已确认）

### CR-01 编码策略参数化

- 默认策略为最大长度 30、字符集 `[A-Za-z0-9_]`、前缀重复长度 8，且各产品共用。
- 可选 `CodingPolicy` 只改变策略参数，不开放算法、规则顺序、题型遍历、字段角色或 issue 结构。
- 默认格式路径允许覆盖 `maxLength`。自定义格式路径接收完整正则和必填错误文案；传入正则后忽略长度，Core 强制整串匹配并拒绝 `g` / `y`。
- 必填独立且先执行。`prefixLength` 属于重复校验，使用正安全整数；默认 8。
- `CodingPaper` 可接收可信产品配置；未传配置时使用 Core 默认策略。当前不接受终端用户任意输入正则。

### IM-01 编码 Excel 模板与全量导入

- 保留 admin 现有模板下载和批量导入能力，成功路径及 Excel 格式不变。
- 固定八列及顺序：题号、变量名、题型、题干、选项或子题、题目ID、编码ID、编码顺序。变量名是唯一写回值，其他描述列不参与编码内容判定；题目ID 定位题目，编码ID 优先定位字段，编码顺序提供结构回退。
- 模板导出当前卷已有编码而非空表；文件名、`Sheet1`、`.xls/.xlsx`、5 MB 上限和首工作表读取行为保持兼容。
- 导入正式语义是全量替换：文件中没有的题目或编码字段必须清空；未知题目 ID 忽略。表格题和清单题当前“应清空但遗漏”的分支按正式语义纠正，不把实现缺陷冻结为契约。
- Core 负责八列结构化数据的生成、结构校验、题型匹配和全量应用；UI/宿主负责文件选择、XLSX 解析/生成和下载。结构失败时原子回滚；可应用但编码内容非法的值仍进入 Draft，后续通过统一编码校验展示问题。

### IM-02 正式详细设计的无损提炼

- 讨论记录是查询事实和决策细节的字典，不是正式详细设计模板；正式设计按正常工程设计结构独立编写。
- §0 是当前结论索引而非全部契约。提炼必须回查最后一次已确认章节及后续评审决定，排除已替代、候选、讨论中和已否决内容。
- 输入输出、默认值、边界、顺序、状态、失败、原子性、公开边界、兼容和验收不得因摘要化丢失。
- 建立“来源 → 正式设计 → 测试/验收”追踪并双向核对；历史推演只保留在讨论记录，除非理由仍直接约束实施。

### IM-03 无远程基础设施时的 Step 1 完成口径

- Step 1 的完成状态为“本地工程与质量基线完成，外部托管/发布接入待办”，不能声称生产发布链路已完成。
- 本地两仓、统一 `npm run verify`、测试、类型、lint、构建、打包、隔离安装、跨包消费和故障注入全部通过后，Step 1 可以完成。
- 远程仓库、真实 CI、分支保护、私有 registry 鉴权和真实发布当前不阻塞；未来 CI 只编排同一套本地门禁。
- 首次 push 前补齐真实 CI 和仓库保护；首次正式发布前补齐 registry 鉴权、发布和拉取验证。

### IM-04 组件库 JavaScript 兼容基线

- 组件库兼容目标独立于业务宿主，不继承 admin、eachina 或 answer 的 browserslist，也不为其 IE 目标降级。
- `wj-core` 与 `wj-ui` 只发布 ESM，JavaScript 语法目标统一为 ES2015；不承诺 IE，不注入全局 polyfill。
- SFC `<script>` 与内部预编译 JavaScript 遵守相同目标。`Promise`、`Map`、`Set` 等标准运行时能力由消费环境提供。
- Vue 2.6/2.7 + webpack4、Vue 3 + webpack5 fixture 验证发布包可以解析、构建、挂载和运行；旧浏览器适配是宿主责任，不反向改变组件库基线。

## 66. 跨阶段架构与工程议题评审：第 2 组（已确认）

> 本组仍按“跨阶段事实字典”记录。以下结论只有与某阶段范围有关并被该阶段正式详细设计选取后，才进入该阶段的质量基线和门禁；不得把本组全部内容机械并入 Step 1。

### IM-05 无 registry 条件下的 UI → Core 依赖与验证

- `wj-ui` 的正式消费者契约继续把最终 Core 包声明为必需 `peerDependency`，不把 Core 打进 UI，也不降级为可选依赖。
- 提交的 UI 源码清单和 lockfile 不得包含 `file:../wj-core`、`.yalc/wj-core` 或临时 tarball 路径；UI 的测试、类型检查和构建不得穿透到 sibling Core 源码。
- 跨包门禁先从 Core 的 `dist` 根生成真实 tarball，再把该 tarball 无写回地注入 UI 的临时验证副本；UI 在该副本中完成依赖安装、测试、类型检查、构建和消费者验证。
- 日常开发可以使用 `yalc` 联调，但 `.yalc/`、yalc 修改后的依赖路径和其他生成内容不得提交，也不能作为发布产物通过的唯一证据。
- 未来接入 registry 只替换“Core 产物从哪里取得”，不改变 UI 只消费已打包 Core 产物的验证边界。Step 1 正式详细设计必须定义统一的 bootstrap/verify 编排和临时目录清理语义。

### IM-06 未知 registry 下的误发布防护

- registry、最终 npm 包名和权限均未确认期间，两个包的源码清单与 `dist/package.json` 都保持 `private: true`，且不写占位 `publishConfig`。
- `private: true` 不阻止 `npm pack`、tarball 检查和隔离安装，因此 Step 1 可以完整验证产物；任何真实 `npm publish` 都应由 npm 在包级阻止。
- Changesets 在此期间只负责版本和 changelog，不得绕过 `private` 执行发布。
- registry 接入时一次性确认准确 registry 和最终 npm 包标识，移除 `private`、写入精确 `publishConfig.registry`，并增加防误源检查。
- 首次正式发布必须在鉴权、发布、从目标 registry 拉取并消费同一产物全部验证后完成；在此之前不得把 Step 1 描述为已具备生产发布链路。

### IM-07 Core 与 UI 的独立发布顺序

- Core 与 UI 是两个独立包和独立仓库，分别维护 Changesets、Release PR、CI、SemVer、tag 和 release；不存在跨仓统一 Release PR、统一 tag 或原子发布事务。
- UI 的交互、样式及其他不依赖新 Core 契约的变化可以独立演进和发布，不要求 Core 先发，也不产生 Core 空版本。
- 只有 UI 变更依赖尚未发布的新 Core 契约时，才先完成 Core 发布，再在 UI 仓更新 peer 范围、验证并发布 UI。
- 跨包变更中 Core 已发布而 UI 失败时保留 Core 版本，不回滚或 unpublish；只修复并重跑 UI 仓，由关联 issue、变更编号或 release note 维护业务追踪。

### IM-08 最终 npm 包标识尚未冻结

- `wj-core` / `wj-ui` 已冻结为仓库名、逻辑包名和未接 registry 期间的临时 npm 基础名；npm scope 是包名组成部分，因此最终 npm 包标识尚未冻结。
- Step 1 的私有本地产物可暂用无 scope 的 `wj-core` / `wj-ui`，但不得据此声称未来 registry 一定采用无 scope 包名。
- 首次正式发布前由公司 registry 规则确定无 scope 或带 scope 的最终标识，并统一更新两个 manifest、UI peer key、源码 import、测试 fixture、tarball 验证和接入文档，再重跑完整 Step 1 门禁。
- 首次发布前的改名不构成对外 breaking change；首次发布后，包名变更不能通过普通 SemVer 升级完成，必须按新包迁移处理。

### IM-09 SFC 与样式发布边界

- 作者态 SFC 只包含 `<template>` 和普通 `<script>`；不得包含 `<style>`、`<style scoped>`、`<style lang="less">`，也不得在 script 中导入 CSS/预处理器文件。
- 作者态样式集中维护在 `src/styles/`，允许使用既定预处理器和 BEM/CSS 变量约束，由构建统一生成唯一的包根 `style.css` 及 `style.css.map`。
- 发布的 `.vue` 文件不含 style block，也不隐式导入样式；宿主通过 `wj-ui/style.css` 显式引入一次。发布清单的 `sideEffects` 只列 `./style.css`。
- 真实组件消费者需要验证：未引入 CSS 时不会被组件隐式加载；显式引入后样式可解析并生效。该验证何时扩展到全部真实题型，由对应阶段按范围制定门禁。

## 67. 跨阶段架构与工程议题评审：第 3 组（已确认）

### IM-10 开发 Node 基线与发布包兼容范围

- Node 24 LTS 是两仓初始化时的开发、测试、构建和未来 CI 基线，不是公共包的消费者运行时契约。
- 源码私有 manifest 可声明 `engines.node: ">=24 <25"`；版本文件锁定具体 Node 补丁版本，`packageManager` 锁定具体 npm 版本，提交 lockfile 并以 `npm ci` 复现安装。
- `dist/package.json` 不写开发期 Node/npm engines；发布物的实际兼容范围由 ESM + ES2015 和真实消费者 fixture 证明。
- 两仓初始 Node/npm 基线一致，但独立仓可分别升级工具链；升级仓独立运行完整门禁，跨包继续通过 tarball 验证，不建立永久同步升级约束。

### IM-11 干净构建与实际打包文件清单

- `dist/`、生成的 `.tgz` 和临时消费者目录均为未提交生成物；完整门禁不得复用开发者已有 `dist`，必须从空的受控构建目录开始。
- `dist/package.json` 从源码侧唯一公共入口和发布配置生成，不手工维护第二份发布清单。
- 门禁通过 `npm pack --json` 读取实际 tarball 文件清单，同时执行允许项和禁止项校验；测试、fixture、开发配置、脚本、缓存、认证文件、lockfile、临时依赖路径和未声明入口不得进入包。
- 已确认的 `.js.map` / `.css.map` 及其 `sourcesContent` 是允许发布内容；不得被通用“源码排除”规则误删。
- tarball 还需验证 manifest、exports、类型声明、依赖、ES2015、隔离安装和实际导入。不强制两次打包字节级哈希一致，以免被非语义 npm 元数据绑定。

### IM-12 sourcemap 门禁与错误类型延后

- `.js.map` / `.css.map` 必须随包发布并包含 `sourcesContent`，生成文件中的引用必须有效；source 路径使用相对路径，不泄露 Windows/Linux 本机绝对路径。`.d.ts.map` 继续不发布。
- SFC 经宿主编译后的 sourcemap 由宿主构建链生成；组件包只保证自身发布源码和预编译模块可追踪。
- 删除架构中尚无需求支撑的 `CoreError` / `QuestionError` 预设，不在 Step 1 冻结公共错误基类或错误码。
- 业务校验失败继续使用 `CodingIssue` 等结构化结果，不抛异常。解析、非法基础结构和内部不变量错误保留底层信息及 cause，但上下文不得包含完整试卷、答案或其他敏感数据。
- Q-LEG-13 继续开放；待 Step 2/Step 3 出现真实错误分类需求后，再设计稳定错误识别契约。

### IM-13 三套 Vue 消费 fixture 的真实隔离

- Vue 2.6、Vue 2.7、Vue 3 fixture 各自拥有独立 manifest、lockfile、安装目录和 `node_modules`，不使用 npm workspace 提升依赖。
- 各 fixture 锁定具体 Vue、compiler、vue-loader、webpack 和相关 loader；Vue 2 runtime 与 `vue-template-compiler` 必须严格同版本。
- fixture 只安装 Core/UI tarball，不引用仓库源码、根 alias、yalc 或 sibling 路径；完整门禁以 `npm ci` 干净安装并断言实际解析版本。
- Step 1 只验证当期已有发布物的安装、入口、peer、CSS 和构建接缝，不为测试发布占位 API。Step 2 加入首个真实题型 SFC，后续阶段按当期实现逐步扩充到最终矩阵。
- fixture 是跨阶段复用基础设施，不意味着任一阶段自动承担尚未实现能力的全部断言。

### IM-14 Windows 与未来 CI 的跨平台门禁

- `test`、`build`、`verify`、`pack` 等公共工程命令必须可在 Windows 和常规 Linux CI 运行；非简单编排使用 Node 脚本，不使用 Bash、PowerShell 专用命令或 POSIX 内联环境变量。
- 路径和 URL 使用 Node 标准 API，不手工拼接分隔符；验证包含空格和非 ASCII 字符的工作路径。
- 正式门禁不依赖 symlink、junction、管理员权限或 shell 特性；跨包继续使用 tarball 和普通目录。
- 临时目录从系统临时目录或明确受控目录创建，删除前验证目标；成功或失败均在 `finally` 清理。子进程透传 stdout/stderr，并以非零退出码传播失败。
- 两仓通过 `.gitattributes` 和 EditorConfig 统一文本编码与换行。Step 1 在当前 Windows 环境验证；首次 push 前在公司实际 CI 平台运行同一命令，不提前声称 Linux 已实测。

## 68. 跨阶段架构与工程议题评审：第 4 组（已确认）

### IM-15 peerDependency 范围与兼容声明

- `vue` 与 Core 均为 UI 的必需 peer，不标记 optional，也不打进 UI。
- Vue peer 使用由实际 fixture 验证的显式版本区间并集，不使用笼统 `>=2.6 <4`；每条支持线至少验证声明下界和一个当前维护版本，具体版本在正式设计中选择。
- Core peer 下界表示 UI 实际需要的最低契约；UI 使用新 Core 能力时提高下界并重跑完整验证。Core 处于 `0.x` 时不默认跨 minor 兼容，进入稳定 major 后再按相应范围管理。
- fixture 断言实际 Vue/Core 位于声明范围，并验证缺失 peer、错误 Vue 和错误 Core 能被门禁识别。
- peer 范围变化必须带 Changeset：扩大已验证范围通常为 patch；提高最低版本或删除支持范围按消费者破坏程度处理。Core 发布本身不强迫 UI 更新。

### IM-16 依赖分类、external 与重复打包

- peerDependencies 用于宿主提供的单例/跨包契约；dependencies 用于发布代码所需且由包管理器安装的运行时依赖；devDependencies 只供开发工具；当前不使用 optionalDependencies。
- Core 以尽量零第三方运行时依赖为目标，但不设绝对禁令；新增依赖必须说明必要性、体积、许可证和替代方案。
- 构建默认 externalize 全部 peer 和普通 runtime dependencies。确需内联的依赖必须进入显式 bundle allowlist 并记录原因；不得既内联又保留为发布 dependencies。
- UI 的 SFC、预编译 JS 和声明不得引用 devDependency、仓库源码或内部绝对路径。
- 门禁检查实际模块图：无未声明依赖、无 devDependency 运行时引用、Vue/Core 未打包、无重复内联；隔离消费者通过 `npm ls --all` 检查 missing、invalid peer 和重复 Vue/Core。
- 富文本等未来大型依赖由对应详细设计决定分类，Step 1 不提前定案。

### IM-17 跨 Vue 版本的公共类型产物

- 公共 Schema、props、events、slots、命令和 ref 方法使用框架无关 TypeScript 接口。
- 题型子路径通过 `index.js` / `index.d.ts` 导出组件，不要求消费者直接为 `.vue` 文件配置类型解析。
- 组件值只声明为最小结构兼容组件类型，不把 Vue 2 `VueConstructor` 或 Vue 3 `DefineComponent` 暴露为公共契约；宿主强类型来自独立 props/event/ref 接口。
- 包内不发布全局 `declare module '*.vue'`。Core 声明不引用 Vue/DOM/UI；UI 公共声明不引用任一代 Vue 专属类型导出。
- 正式设计选择最低支持的 TypeScript 声明语法版本，并与当前开发版本共同解析 tarball 根入口和全部公共子路径；不使用按 TypeScript 版本工作的 `typesVersions` 冒充 Vue 版本分流。
- Step 1 只建立声明生成/解析门禁；完整 Vue 模板 props 推断若成为真实需求，另行评审双类型入口或适配包。

### IM-18 现代 exports 与 webpack4 实体路径一致性

- 源码唯一公共入口清单同时生成 `exports`、根 `main/module/types`、公开物理子路径及对应声明。
- `exports` 显式列出根、题型、shell、richtext 和 CSS，不使用通配符或 `require` 条件；JS 条件指向同一 ESM 文件，types 指向对应声明。
- 每个公开子路径均落为真实目录与 `index.js` / `index.d.ts`，供忽略 exports 的 webpack4 解析。
- 包内 ESM、复制后的 SFC script 和声明相对 import 使用明确 `.js` 扩展名。内部文件可以为 SFC 相对依赖存在，但不进入 exports 或公共兼容承诺。
- `style.css` 同时具备 exports 映射和包根实体文件。
- tarball 门禁分别验证 Node ESM、TypeScript、webpack4 实体入口/CSS、现代深路径阻断和不支持 `require()`；exports、实体或声明不一致即失败。

### IM-19 私有阶段 Changesets 与首次发布状态机

- 私有阶段仍验证 Changesets 的版本/changelog 行为，但不执行真实 publish、tag 或 release。
- Step 1 在临时仓库副本运行合成 Changeset，验证只修改本仓、无变更时无空版本、无远程副作用；测试 changeset 和生成结果不提交。
- 私有版本只需合法且可支撑 tarball/依赖验证，首个正式版本在 registry onboarding 时确定。
- 发布命令双重保护：`private: true` 时在网络前失败；移除 private 后若最终包名、准确 registry、CI 身份或目标源校验缺失也失败。
- Release PR 自动创建、受保护分支合并和远程触发在首次 push 前实测；Step 1 本地只证明版本/changelog 逻辑和发布防护。
- 首次正式发布由每仓独立完成最终包名/版本、UI peer、private/publishConfig、完整验证、发布、目标源重装和成功后 tag/release；不建立跨仓首发事务。

## 69. 跨阶段架构与工程议题评审：第 5 组（已确认）

### IM-20 依赖更新、安全漏洞与许可证治理

- `package.json` 保留经过验证的语义版本范围并提交 `package-lock.json`；所有可复现门禁使用 `npm ci`，manifest 与锁文件不一致立即失败。
- 新增或升级直接依赖必须记录用途、依赖类别、external/内联方式、体积影响、许可证、兼容范围和替代方案；传递依赖变化也必须通过锁文件审查。
- 门禁从实际安装图和 tarball 运行时模块图生成依赖及许可证清单。未知许可证、无许可证或违反公司策略的依赖在明确审批前不得公开发布。
- 当前没有公司许可证白名单时不擅自制定法律规则；真实规则接入后再转为自动阻断。
- 在线漏洞库不可用时，`npm audit` 或等价扫描不作为 Step 1 本地完成门禁，也不得声称已经完成安全扫描；具备网络和 CI 后，在公开发布前执行。
- 可达的生产运行时高危、严重漏洞阻断发布。开发依赖或不可达传递漏洞可以评估处置，但例外必须记录理由、责任人和到期时间。
- 自动依赖更新和定期扫描属于 CI 建立后的治理能力。该治理不改变运行时依赖默认 external、Core 尽量零第三方运行时依赖等已冻结边界。

### IM-21 公共 API 兼容性与 SemVer 定级

- 公共契约包括包名和公开子路径、导出符号、TypeScript 类型、组件 props/events/slots/ref 命令、公开 CSS 入口与变量、peer 范围及文档明确承诺的可观察行为。
- 未导出的内部文件、webpack4 恰好可访问的实体路径、未承诺的 DOM 层级和内部 class 不属于公共 API。
- 每次正式发布保存由实际 tarball 生成的机器可读 API 基线；后续版本与上一正式版本比较，不与源码目录或临时构建结果比较。
- 静态门禁检查导出删除/重命名、类型收窄、参数或子路径变化、公开 CSS 契约变化和 peer 下界提高；可观察行为由契约测试与特征测试覆盖，声明 diff 不能替代行为评审。
- 公共契约变化没有 Changeset，或 breaking 变化的版本级别不足，均阻断发布；无法自动判定的行为变化由评审明确分类。
- `1.0.0` 后 breaking 升 major、兼容新增升 minor、兼容修复升 patch；`0.x` 阶段 breaking 升 minor、修复升 patch，并在 changelog 明确标注。
- 首次公开发布建立对外 API 基线；此前调整不构成已发布消费者的 SemVer 破坏，但修改冻结架构仍须明确授权。Step 1 只建立提取、比较和故障样本机制，不伪造上一正式版本。

### IM-22 质量门禁自身的可靠性

- `npm test` 和 `npm run verify` 必须非交互、非 watch、结果确定，并为子进程设置有界超时；超时后终止完整进程树、返回非零状态并执行安全清理。
- 随机数据必须固定或输出 seed；测试不得依赖当前时间、固定本机端口、执行顺序或共享临时目录。并行执行使用独立临时目录和动态端口。
- 必需门禁不允许自动重试把首次失败改成通过；诊断性重跑不改变原门禁失败结果。
- 测试执行不依赖未声明的外部服务；依赖下载、在线漏洞库和真实 registry 等外部条件与本地确定性门禁分层。
- Step 1 验收以及门禁实现变化时，在临时副本中执行负向样本，至少证明测试失败、类型错误、lint 错误、陈旧/非法 pack 文件、破损 exports/声明、依赖或 peer 污染、消费者构建失败和发布保护缺失能够阻断对应门禁。
- 故障样本不得修改正式工作树；失败时先输出命令、退出码、关键路径和诊断信息，再按安全规则清理。完整性按风险类别判断，不以固定测试条数衡量。
- 该要求是 Step 1 自身质量基线，不把后续业务阶段的测试矩阵提前纳入 Step 1。

### IM-23 发布包元数据与消费者文档

- 两包分别维护面向消费者的 `README.md` 和 `CHANGELOG.md` 并随实际 tarball 发布；开发流程、测试说明和内部设计文档留在仓库。
- Core README 说明安装、ESM 导入、公开子路径、输入输出边界和框架无关性。UI README 说明 Vue/Core peer、ESM-only、宿主编译 `.vue` 的要求、组件/题型子路径及显式引入一次 `style.css`。
- README 的导入路径与接入方式由对应隔离消费者实际使用；Changesets 生成 changelog，首次公开发布前不以空文件或虚构历史冒充已有版本。
- 公司许可证尚未提供时使用 `license: "UNLICENSED"`，不擅自选择开源许可证或编写法律文本。首次公开发布前确认获批许可证，并按要求把 `LICENSE` / `NOTICE` 纳入 tarball。
- 未知的 `repository`、`homepage`、`bugs`、作者和支持渠道直接省略，不写占位 URL 或个人信息；首次 onboarding 时与最终包名、registry 一起补齐真实值。
- `files` 白名单包含必要运行文件、声明、sourcemap、README、CHANGELOG 和获批法律文件；门禁检查必需项存在、内部文档和敏感配置不存在。
- 描述字段只陈述当前已实现能力，不把冻结设计或未来阶段能力写成已交付功能。Step 1 可完成私有包的真实 README、CHANGELOG 骨架和 `UNLICENSED` 状态。

### IM-24 Step 1 对冻结架构和实际需求的完整性审计

- 纳入 IM-20～IM-23 后，Step 1 适用的冻结架构要点均有讨论映射，也没有发现与冻结架构冲突的已确认讨论结论。该结论只证明讨论级映射完整，不代表正式详细设计、测试设计或实现方案已经完整可执行。
- 双仓与依赖方向、构建发布形态、消费兼容、依赖和包质量、测试可信度、发布治理及当前 npm/Windows/Vue 2.6 + webpack4/无 CI registry 环境均已覆盖。
- Paper、Adapter、Coding、Excel、题型和富文本等后续业务结论与冻结架构一致，但不进入 Step 1 实现或完成门禁。外部 CI、分支保护、registry、法律审批和在线漏洞库继续按真实条件后置。
- 正式详细设计建立完整的 `P0S1-A*` 架构约束矩阵，每项明确标注“实现、自动验证、条件式后置或本阶段不适用”，不得无解释遗漏。
- 规划仓只跟踪文档与 OpenSpec；根 `.gitignore` 已忽略 `wj-core/` 与 `wj-ui/`，两者必须分别初始化为独立 Git 仓，不得变成规划仓中的普通目录、gitlink 或 submodule。
- Step 1 只提供验证真实工程接缝所需的最小入口，不创建虚假题型、组件或业务 API；Step 2 的 RED 测试必须能直接落在该基线上。
- 正式设计按目标、边界、模块、数据、接口、流程、异常和验收重新组织，并通过双向追踪证明确认项无损进入设计且未从历史候选中擅自新增。

## 70. 跨阶段架构与工程完整问题记录（25 项，全部确认）

| ID | 问题 | 已确认结论摘要 | 详细记录 |
|---|---|---|---|
| CR-01 | 编码策略可配置但不能外泄引擎职责 | 默认通用策略保留；最大长度、自定义完整正则和重复前缀长度有限参数化，Core 固定规则顺序和语义 | §65 |
| IM-01 | 编码 Excel 导入/模板兼容 | 保留八列、首表、xls/xlsx、5 MB 和原文件名行为；结构化行由 Core 处理，导入全量替换，缺失即清空 | §65 |
| IM-02 | 讨论记录不能充当正式详细设计 | 正式设计按正常结构重组，以双向追踪证明已确认结论无损且无擅自新增 | §65 |
| IM-03 | Step 1 完成门禁边界不清 | Step 1 使用自身工程质量基线；外部 CI/registry 条件式后置，后续阶段矩阵不自动进入本阶段 | §65 |
| IM-04 | 组件库兼容目标被宿主历史环境绑架 | 两包以 ESM + ES2015 为常规组件库基线，不继承宿主 browserslist、不承诺 IE 或注入 polyfill | §65 |
| IM-05 | UI 跨仓验证可能穿透 Core 源码 | Core tarball 无写回注入临时 UI 副本；提交的 manifest/lock 不含 sibling、yalc 或临时路径 | §66 |
| IM-06 | registry 未知时存在误发布风险 | 源码和 dist 均 `private: true` 且无占位 `publishConfig`；真实发布前完成目标源和权限校验 | §66 |
| IM-07 | Core/UI 发布顺序被错误锁步 | 两仓独立版本和发布；仅 UI 依赖未发布 Core 契约时先发 Core，不做跨仓事务或回滚已发版本 | §66 |
| IM-08 | 临时逻辑名被误当最终 npm 标识 | `wj-core`/`wj-ui` 是当前基础名；最终 scope/标识在首次发布前确认并全量更新验证 | §66 |
| IM-09 | SFC 样式边界可能产生隐式副作用 | SFC 无 style block/CSS import；`src/styles/` 只生成唯一 `style.css`，由宿主显式引入 | §66 |
| IM-10 | 开发 Node 与消费者兼容范围混淆 | Node 24 仅为开发基线；发布 manifest 不携带开发 engines，两仓可独立升级工具链 | §67 |
| IM-11 | 陈旧 dist 或打包默认行为污染发布物 | 从空目录构建并用 `npm pack --json` 校验实际允许/禁止清单，不追求无意义的字节哈希一致 | §67 |
| IM-12 | sourcemap 与错误类型设计失真 | 发布有效相对路径、含 sourcesContent 的 map；不发布 d.ts.map，不提前冻结无需求支撑的错误基类 | §67 |
| IM-13 | 三套 Vue fixture 可能共享依赖而形成假兼容 | 每套独立 manifest/lock/install/node_modules，只消费 tarball；Step 1 只测已有包接缝 | §67 |
| IM-14 | 门禁依赖 Windows/POSIX 特性 | 公共命令跨平台，复杂编排用 Node；临时目录安全清理，当前只声明 Windows 已实测 | §67 |
| IM-15 | peer 范围宽于实际验证能力 | Vue/Core peer 均必需且范围只覆盖真实 fixture；范围变化按消费者影响带 Changeset | §68 |
| IM-16 | 依赖分类和打包边界不明确 | peer/dependency/devDependency 明确分类，默认 external；内联需 allowlist，模块图阻断未声明和重复依赖 | §68 |
| IM-17 | 公共类型绑定单一 Vue 版本 | 公共契约使用框架无关接口和最小组件类型；不发布 Vue 专属类型或全局 SFC shim | §68 |
| IM-18 | 现代 exports 与 webpack4 解析路径漂移 | 唯一入口清单生成 exports、实体 JS/types 和 CSS；分别验证现代、webpack4、TS 与不支持 require | §68 |
| IM-19 | 私有阶段无法验证正式发布状态机 | 临时副本模拟 Changesets；发布双重前置保护，远程 Release PR 和首发 onboarding 条件具备后实测 | §68 |
| IM-20 | 依赖更新、安全和许可证缺少治理 | npm ci 保证锁定；依赖变更留审计，生成许可证清单；在线漏洞和公司法律规则按真实条件启用 | §69 |
| IM-21 | SemVer 只依赖人工 Changeset | 从正式 tarball 建 API 基线，静态差异加行为契约共同定级；首次发布前不伪造历史基线 | §69 |
| IM-22 | 门禁可能不确定或无法证明会失败 | verify 非交互、有界、隔离且不以重试掩盖失败；临时负向样本验证关键风险类别 | §69 |
| IM-23 | 包能安装但元数据和接入文档不可用 | 两包发布真实 README/CHANGELOG；未知法律和地址不造假，README 路径由消费者 fixture 验证 | §69 |
| IM-24 | Step 1 是否符合并映射冻结架构 | 讨论级映射通过；不等同于正式设计完整，正式设计仍须用 P0S1-A 矩阵处理全部适用、后置和不适用约束 | §69、§71 |

评审状态：以上 25 项均已由用户逐项确认。本文继续作为跨阶段事实、约束、例外和取舍字典，不直接作为任何阶段的实施文档或阶段门禁。

## 71. 独立架构与详细设计完整性复评（2026-07-30）

本节补充独立复评发现，并按已确认的新阶段划分指定唯一处理时点。问题进入对应阶段的正式详细设计和测试设计前，不得声称已经关闭。

| ID | 问题 | 归属阶段 | 关闭要求 |
|---|---|---|---|
| RV-01 | fixture 固定 lockfile 与动态 tarball 安装无法直接同时满足 `npm ci` | Step 1 | 明确临时 manifest/lock 的生成、安装、清理和源 fixture 无写回流程 |
| RV-02 | UI 原始 `.vue` 公共入口无法由 Node ESM 直接执行 | Step 1 | Core/纯 JS 与 UI SFC 使用不同的入口验证，统一公开路径和契约而非强制统一加载器 |
| RV-03 | bundle 内联依赖无法仅由安装图证明许可证归属 | Step 1 | 从实际 bundle 模块图生成内联依赖、版本和许可证清单 |
| RV-04 | IM-24 把讨论级架构映射误表述为完整设计无遗漏 | 当前文档治理 | 已在 §69、§70 收窄；正式设计仍须建立追踪矩阵 |
| RV-05 | Coding 全卷同步校验没有代表性和极限规模性能基线 | Step 3 | UI 单文档的 Coding 模块定义样本、延迟、内存和浏览器验收方法 |
| RV-06 | UI 缺少可验收的无障碍与浏览器支持契约 | Step 3 | UI 公共模块定基线，Step 7 各题型继承并回归 |
| RV-07 | 富文本 HTML 输入、编辑和只读渲染缺少安全信任边界 | Step 4 | 定义清洗、协议白名单、历史兼容和安全回归 |
| RV-08 | 交互题 iframe、`postMessage`、origin、sandbox 和权限边界未定义 | Step 7 交互题批次 | 交互题实现前形成安全设计和自动化测试 |
| RV-09 | publish 超时后 registry 可能已接收版本，原同版本重试策略不幂等 | 首次真实 registry onboarding | 按远端版本和产物 integrity 判定发布、续跑或硬停止 |

阶段依据：`2026-07-30-refactor-stage-governance-design.md`。当前只允许继续展开 Step 1 基建的 RV-01～RV-03；其余问题保留事实和归属，到对应阶段再讨论细节。
