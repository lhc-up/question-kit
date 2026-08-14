## Context

总体架构与 Step 1 的详细设计、测试设计和追踪矩阵已经冻结。规划仓当前只保存文档与 OpenSpec，根目录下尚无三个目标实现仓；`openspec/specs/` 也没有已归档主规格。本 change 必须投影 `P0S1-R001` 至 `P0S1-R017` 和 `P0S1-T001` 至 `P0S1-T105`，不得成为新的设计真源。

实现发生在规划仓忽略的三个独立 Git 仓中，因此规划仓只提交 change、追踪状态和跨仓结果；各目标仓分别提交自身源码、lockfile、配置和验证脚本。

## Goals / Non-Goals

**Goals:**

- 建立三个可独立安装、验证、版本化和发布的最小真实包。
- 让三包联合验证只消费 tarball 或正式包，不读取相邻源码。
- 将 105 个冻结测试编号落实为可执行检查或有真实原因的条件式状态。
- 让本地门禁能够在 Windows 复现，并为首次远程 CI/Linux 验证保留同源入口。

**Non-Goals:**

- 不实现题型、Paper、答案、规则、RichText 内核或具体 UI 组件。
- 不以占位 API、虚构 npm 发布、虚构许可证或未执行的远程 CI 满足门禁。
- 不在规划仓中建立 workspace、submodule 或三包源码镜像。

## Decisions

### 1. 规划仓与三个实现仓分离

在规划仓根目录创建 `wj-core/`、`editor/`、`wj-ui/`，每个目录独立 `git init`。规划仓 `.gitignore` 保持忽略三者；跨仓状态由 OpenSpec task、稳定测试编号和提交哈希记录，不用 gitlink 固化。

选择该方案是为了保持三个 npm 包真实独立的生命周期。备选的 monorepo/workspace、submodule 和在规划仓直接跟踪源码都会弱化冻结的仓库边界，因此不采用。

### 2. 以共享约定而非共享源码建立一致工具链

三个仓分别维护 `package.json`、`package-lock.json`、TypeScript/Rollup/Vitest/ESLint/Stylelint/Prettier 配置和跨平台 Node 脚本。初始版本统一，后续可独立升级；实现时精确锁定 Node 24 LTS 补丁、npm 和开发依赖版本。

不创建规划仓 workspace 或公共配置包，因为 Step 1 尚无第四个可发布工具包需求。少量配置重复换取仓库独立性，差异通过相同脚本名、fixture 和追踪测试约束。

### 3. 发布包从受控 staging package 生成

每仓先 clean build，再从 ignored staging package 生成消费者 manifest，复制允许的 `dist/`、README、CHANGELOG、sourcemap 和法律文件并执行 `npm pack --json`。源码 manifest 是唯一手写来源，消费者 manifest 由脚本生成且删除 scripts、devDependencies、packageManager 和开发期 engines。

直接在仓库根 pack 会泄漏开发文件；直接 pack `dist/` 又会让源码与消费者 manifest 分裂，因此采用生成式 staging。生成目录、tarball、临时消费者和报告均不提交。

### 4. 公开入口、依赖和类型由真实 tarball 验证

Core 和 Editor 只发布框架无关的最小 ESM/类型入口；UI 发布根入口、shell、单套 SFC facade 和 `style.css`。Core/Editor 对 UI 是正式 dependencies，但在 UI bundle 中 external；Vue 仅按冻结范围作为适用包的 peer。相对 JavaScript import 使用 `.js`，不提供 `require()` 或全局 Vue shim。

入口清单同时驱动 exports、文件复制、类型解析、API 基线、package smoke 和 yalc 内容，避免多份白名单漂移。

### 5. Vue 兼容性由三套隔离消费者证明

`wj-ui/fixtures/consumers` 下维护 Vue 2.6.14 + webpack 4、Vue 2.7.16 + webpack 4、Vue 3.5.41 + webpack 5 三套固定 manifest/lockfile。执行时复制到临时目录，把本次动态 tarball 路径写入临时 manifest，生成匹配 lockfile 后再执行 `npm ci`，源 fixture 不写回。

Vue 3 是组件单测主环境；Vue 2 不复制完整单测，只承担真实包消费和浏览器冒烟。Node 不能原生加载 `.vue`，因此纯 JS 入口由 Node ESM smoke 验证，SFC 由各自 webpack 链路编译后交给 Playwright。

### 6. 门禁分层并用临时负向样本自证

每仓 `verify` 依次覆盖静态检查、类型、单测、clean build、pack、publint、声明解析、模块图、依赖/许可证、API 和 package smoke；`wj-ui` 追加三包联合 fixture。复杂编排使用 Node 标准 API、动态临时目录/端口、有界超时和完整进程树终止。

故障注入只在临时仓库副本运行，覆盖冻结测试设计列出的错误类型。自动重试不得把首次失败改成通过；诊断性重跑单独记录。

### 7. 三仓独立版本化，远程能力按事实分流

每仓独立配置 Changesets、changelog、版本和发布保护。跨包变更先在 Core/Editor 形成通过门禁的 tarball或正式版本，再升级 UI dependency 并运行联合 fixture。真实 npm scope 权限、2FA、远程 CI、分支保护、在线漏洞库和法律审批不可用时记录 blocked，不影响已完成的本地证据，也不得描述为 pass。

## Risks / Trade-offs

- [三个仓重复工具配置，可能逐渐漂移] -> 用统一脚本名、同一批稳定测试编号和跨仓 tarball fixture 检测差异；升级工具链时各仓独立跑完整门禁。
- [Vue 2/webpack 4 与 Node 24 工具链可能不兼容] -> 仅 fixture job 可切换到记录过的兼容 Node 版本，不降低三仓开发基线，也不跳过消费者验证。
- [动态 tarball 与固定 fixture lockfile 冲突] -> 固定源 fixture，安装时在临时副本生成 tarball 专用 lockfile并执行 `npm ci`，结束后清理且不写回。
- [公共 npm 或远程 CI 条件不可用] -> 将本地证据与外部状态分开记录，外部项保持 blocked，首次可用时运行同源命令补证据。
- [规划仓无法直接跟踪三个实现仓代码] -> 每仓独立提交，规划仓 tasks 记录提交哈希、门禁结果和仍 blocked 的外部项。

## Migration Plan

1. 在规划仓完成并验证本 OpenSpec change，建立 Scenario/Task 与冻结编号映射。
2. 依次初始化 `wj-core`、`editor`、`wj-ui` 独立仓及公共工具基线，分别提交初始脚手架。
3. 完成三包构建、staging pack 和 package smoke，再建立 UI 的三套消费者 fixture。
4. 落地完整正向门禁和临时负向样本，记录 `P0S1-T001` 至 `T105` 结果。
5. 分别提交三个实现仓；规划仓更新追踪矩阵和进度，记录提交哈希与条件式后置项。
6. 任一阶段失败时只回退对应目标仓尚未确认的提交或配置，不修改冻结设计，也不伪装其他仓已回滚。
