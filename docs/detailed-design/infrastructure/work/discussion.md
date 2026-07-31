# 基建跨阶段讨论输入

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md`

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
