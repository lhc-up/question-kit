## Why

当前规划仓已经冻结三包总体架构和 Step 1 基建设计，但 `wj-core`、`editor`、`wj-ui` 三个独立仓库尚未建立，后续业务实现缺少可安装、可验证、可独立发布的真实包边界。现在需要先落地工程与质量基线，避免 Step 2 继续建立在文档或源码穿透之上。

## What Changes

- 在规划仓根目录创建并分别初始化 `wj-core`、`editor`、`wj-ui` 三个独立 Git 仓库，规划仓仅跟踪文档与 OpenSpec。
- 为三包建立统一的 Node/npm/TypeScript/Rollup/Vitest 工具链、公开入口、声明、sourcemap、样式和 tarball 交付契约。
- 在 `wj-ui` 仓建立 Vue 2.6、Vue 2.7、Vue 3 三套隔离消费者 fixture，使用真实三包 tarball、webpack 和 Playwright 验证消费路径。
- 建立 lint、typecheck、test、build、package smoke、依赖与许可证、API 基线、Changesets 和发布保护门禁，并用临时负向样本证明失败能够阻断。
- 保留三包独立 SemVer 与发布节奏；公共契约变更由提供方先形成可安装版本，再由消费方升级和联合验证。
- 不创建题型、Paper、RichText 内核或 UI 业务组件等占位 API；外部 CI、npm 权限和真实发布只按实际条件记录结果。

## Capabilities

### New Capabilities

- `repository-foundation`: 三个目标仓的独立 Git 边界、目录、工具链、lockfile 和统一脚本基线。
- `package-delivery-contract`: 三包的构建产物、manifest、公开入口、依赖方向、类型声明、样式和真实 tarball 自洽契约。
- `consumer-compatibility-matrix`: Vue 2.6、Vue 2.7、Vue 3 隔离消费者对真实三包 tarball 的构建与浏览器验证能力。
- `quality-release-governance`: 可复现质量门禁、持续回归、API/依赖/许可证治理、Changesets、版本和发布保护能力。

### Modified Capabilities

无。当前 `openspec/specs/` 中尚无已发布的主规格。

## Impact

- 新增根目录下三个独立 Git 仓库：`wj-core/`、`editor/`、`wj-ui/`，它们继续由规划仓 `.gitignore` 排除。
- 新增 npm 包 `@liyun-fe/wj-core`、`@liyun-fe/editor`、`@liyun-fe/wj-ui` 的工程和交付基线。
- 新增真实消费者 fixture、跨仓 tarball 验证脚本及三仓独立质量/版本治理配置。
- 不修改现有业务系统源码，也不发布尚未设计的业务 API。
