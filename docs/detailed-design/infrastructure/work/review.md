# 基建评审问题

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md`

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

## 汇总原文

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
| RV-01 | fixture 固定 lockfile 与动态 tarball 安装无法直接同时满足 `npm ci` | Step 1 | 明确临时 manifest/lock 的生成、安装、清理和源 fixture 无写回流程 |
| RV-02 | UI 原始 `.vue` 公共入口无法由 Node ESM 直接执行 | Step 1 | Core/纯 JS 与 UI SFC 使用不同的入口验证，统一公开路径和契约而非强制统一加载器 |
| RV-03 | bundle 内联依赖无法仅由安装图证明许可证归属 | Step 1 | 从实际 bundle 模块图生成内联依赖、版本和许可证清单 |
| RV-09 | publish 超时后 registry 可能已接收版本，原同版本重试策略不幂等 | 首次真实 registry onboarding | 按远端版本和产物 integrity 判定发布、续跑或硬停止 |
