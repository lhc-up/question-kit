## Purpose

定义三个 npm 包从源码到真实 tarball 的可观察交付契约，确保公开入口、类型、样式和依赖关系能够被下游独立消费而不依赖相邻源码。

## ADDED Requirements

### Requirement: 三包生成一致的模块与类型产物
三个包 MUST 独立生成 ESM、ES2015、类型声明和带 `sourcesContent` 的 sourcemap，不得发布 CJS、UMD、IIFE、全局 polyfill 或 `d.ts.map`；构建或声明错误 MUST 阻断交付。对应需求：`P0S1-R003`。

#### Scenario: P0S1-SC003 构建产物满足基线
- **WHEN** 对三个干净仓库执行构建并检查输出，同时注入一次类型或构建错误
- **THEN** 正常输出只包含允许的模块、声明和 sourcemap，错误样本以非零状态阻断且不产生可验收包

### Requirement: 公开包入口与 tarball 一致
三个包 MUST 使用已冻结的 scoped 包名，并仅通过消费者 manifest 白名单暴露真实存在的公开入口；未公开内部路径 MUST 无法消费，消费者 manifest MUST 由单一配置源生成且不泄漏开发字段。对应需求：`P0S1-R004`。

#### Scenario: P0S1-SC004 公开入口白名单生效
- **WHEN** 从 clean build 生成 tarball 并逐一解析根入口、公开子路径和一个内部路径
- **THEN** 所有白名单入口及声明可解析，内部路径被 exports 阻断，tarball 文件与 manifest 声明一致

### Requirement: 依赖方向和 external 边界可审计
`wj-core` MUST 不依赖 Vue、DOM、Editor 或 UI；Editor MUST 不依赖 Core、UI 或问卷业务；UI MAY 依赖 Core 和 Editor，但 MUST 通过正式包依赖并保持构建 external，不得复制、穿透或重复内联其源码。对应需求：`P0S1-R005`。

#### Scenario: P0S1-SC005 三包依赖图符合拓扑
- **WHEN** 检查三个 manifest、安装图和 bundle 模块图
- **THEN** 依赖方向符合冻结拓扑，不存在本地路径、源码穿透、依赖包重复内联或未允许的运行时依赖

### Requirement: UI 提供单套跨 Vue 发布物
`wj-ui` MUST 发布一套可由 Vue 2.6、Vue 2.7 和 Vue 3 消费的普通 SFC facade 与唯一显式样式入口；Vue peer MUST 为 `~2.6.14 || ~2.7.16 || ^3.5.41`，UI JavaScript 和类型不得绑定单一 Vue 主版本。对应需求：`P0S1-R006`。

#### Scenario: P0S1-SC006 UI 发布边界保持跨版本
- **WHEN** 检查 UI tarball 的 SFC、公开 facade、样式、类型和 peer 声明
- **THEN** tarball 只有一套跨版本 SFC 和一个公开样式入口，不含已禁止的主版本专属写法，peer 与冻结范围一致

### Requirement: 真实 tarball 必须自洽
三个包 MUST 从干净构建的 staging package 生成 tarball，并在隔离临时消费者中完成安装、入口、声明、样式和文件清单验证；yalc 仅可用于联调，不得替代 tarball 验收。对应需求：`P0S1-R007`。

#### Scenario: P0S1-SC007 隔离消费者只依赖 tarball
- **WHEN** 清理生成目录、构建三个包并在无相邻源码访问的临时目录安装 tarball
- **THEN** 安装与公开入口验证通过，包内不含 lockfile、开发文件、陈旧产物或未声明文件，源仓和固定 fixture 不被写回
