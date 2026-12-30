# 首次 npm alpha 发布实施计划

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** 打通本地验证、GitHub CI、受保护手动发布及公共 npm 精确版本重装验证。

**Architecture:** 继续使用现有 monorepo、独立包与 `release.yml`，按 Core、Editor、UI 顺序交付。用户明确选择 MIT；首次版本沿用既有发布契约 `0.0.1-alpha.0`，使用 `alpha` dist-tag。真实账号权限和 OIDC 必须实测，不以本地配置代替。

**Tech Stack:** Node 24.19.0、npm 11.17.0、Changesets、GitHub Actions、npm OIDC。

## 授权与设计

- 用户要求“把这个流程先调通”，并明确许可证为 MIT。
- 保留既定手动发布方案；推送触发 CI，发布由单独手动工作流执行。
- 不增加自动发布或长期 Token。首次不存在的包需使用 npm 支持的首次引导流程，创建包后再配置可信发布身份。
- 在隔离 worktree 实施；业务源码及公开 API 不在本次范围。

## Task 1：建立基线与真实阻塞证据

1. 确认远程 CI、本地账号登录、公共 npm 包存在情况。
2. 使用独立本地工具目录运行项目要求的 Node/npm，不修改用户默认版本。
3. 安装依赖并运行根测试，记录基线。

## Task 2：MIT 和首次 alpha 包产物

1. 先写公开包准备回归，验证当前缺少许可证和发布配置而失败。
2. 为三个包加入 MIT LICENSE、NOTICE，调整 manifest、lock、consumer 文件白名单与第一方依赖许可证策略。
3. 准备 `0.0.1-alpha.0` 和对应 Changelog，保留完整变更证据；UI 的正式包依赖跟随提供方版本。
4. 将私有 onboarding 专用断言更新为公开包产物检查，同时保留拒绝私有包、无身份和错误 registry 的负例。

## Task 3：实际工作流兼容与本地验证

1. 回归 Actions detached checkout 中 main 分支识别，修复既有发布脚本的空分支问题。
2. 核对所有包的真实 tarball、许可证文件、发布命令和精确版本验证；保留认证前置检查。
3. 运行根测试、三包完整 verify，修复实际失败并重复相关检查。

## Task 4：远程发布闭环

1. 真实登录后确认 npm scope 权限，配置 GitHub 发布 environment 和分支限制。
2. 提交推送并等待本次 Linux CI 成功。
3. 按 npm 当前支持方式完成首次创建，再配置三个包 Trusted Publisher。
4. 执行手动发布并验证精确版本与 integrity；已有同版本只核对，不覆盖、不盲目重试。
5. 更新操作文档和证据；若需用户登录或二次认证，明确剩余步骤并保持未完成状态。
