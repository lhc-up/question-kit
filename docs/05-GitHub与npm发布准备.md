# 05 GitHub 与 npm 发布准备

日期：2026-12-31。当前仓库：`git@github.com:lhc-up/question-kit.git`。

## 已确认的仓库契约

GitHub 使用个人账号 `lhc-up`，仓库名为 `question-kit`；npm 继续使用 `@liyun-fe` scope。两个平台的账号、组织、权限和可见性分别管理，个人 GitHub 仓库不要求将 npm 包改成个人 scope。

当前采用一个 Git 仓库、三个独立 npm 包，目录为 `packages/wj-core`、`packages/editor`、`packages/wj-ui`。三包的职责、独立版本、公开入口、依赖方向和真实 tarball 验收保持不变。根脚本统一编排，首轮保留各包独立 lockfile，不合并依赖锁或使用 workspace 软链接替代消费验收。

这项已获授权的拓扑修订替代旧设计中“三个独立 Git 仓、父仓忽略”的要求。历史日期记录、evidence 和归档 OpenSpec 保留原始事实，不代表当前目录要求。

## 当前准备状态

- 根 README、Node/npm 基线、安装/测试/构建/校验入口及 GitHub 元数据配置工具。
- 三个完整历史通过非 squash subtree 导入；原仓 HEAD 均在迁移分支历史中可达。
- 三包 repository 元数据指向同一 GitHub URL，directory 分别定位各包；真实 tarball 保留这些元数据。
- 独立 tag 格式为 `<完整包名>@<版本>`，例如 `@liyun-fe/editor@0.0.1-alpha.1`。
- Linux CI 配置在 `.github/workflows/ci.yml`。普通 PR 和 main/develop 推送只校验，不发布。
- `.github/workflows/release.yml` 只允许 main 上手动选择一个包，经 `npm-release` environment 后执行完整验证和精确产物检查；OIDC 是默认认证方式，首次创建包可显式选择 bootstrap token。
- GitHub `main` 当前为 `99eb809`，PR CI 已通过。npm 账号 `lhc-up` 已确认为 `@liyun-fe` owner；GitHub `npm-release` environment 已限制 main、配置本人审批，并设置 scope owner 核验变量。
- 三包的 `0.0.1-alpha.0` 首发已完成，许可证为 MIT。根命令 `npm run release:version -- <wj-core|editor|wj-ui>` 使用真实 Changesets 处理独立包历史和 alpha 预发布状态。
- 首发用的 `NPM_BOOTSTRAP_TOKEN` 已存入 GitHub environment secret；令牌值仅由 GitHub Actions 注入发布步骤。
- 2026-12-30 已依次发布并验证 `@liyun-fe/wj-core@0.0.1-alpha.0`、`@liyun-fe/editor@0.0.1-alpha.0`、`@liyun-fe/wj-ui@0.0.1-alpha.0`。精确版本的公共 npm tarball integrity、入口和最小消费者安装均通过；三个包级 tag 与 GitHub prerelease 均已创建。
- 发布 Actions：`wj-core` run `52708578091`、`editor` run `52715805112`、`wj-ui` run `52726839257`。前两个 run 的发布步骤成功，但早期 5 分钟传播等待不足；后续只读精确验证成功。`wj-ui` 使用 10 分钟传播等待后，在第 20 次检查通过。
- 完整 integrity：`wj-core` `sha512-ZB2Vghr/xizW1pVmMuKhAiMUkHm1wUfTHaIY8bQ32Hs88+fBXRp46T+Ro5vb+PSGN9kT26V/vcH0kJYbtm8dwQ==`；`editor` `sha512-9Uc856GI1Khv2tkfkwJ/tzXqNYUMpEDg9hMBTfXyrxc0o68x2Q2Fb7HBFu77BISdjRrrsCXmGGs6lTxxmfrAXA==`；`wj-ui` `sha512-izRx5WcUtFWcG/Z3qUDnZGmtvkGjrcRPJyiVOSVLgGTrgc2SAPD91axMZg0lMp+fkzL+zAB2g+4/vXLs7oz7rA==`。
- 2026-12-30 至 2026-12-31，`0.0.1-alpha.1` 已按 wj-core、editor、wj-ui 顺序使用默认 `oidc` 模式发布；三次发布均通过完整 verify、npm registry 精确 integrity 校验和最小消费者安装，并创建包级 Git tag 与 GitHub prerelease。Runs：wj-core [52744279650](https://github.com/lhc-up/question-kit/actions/runs/52744279650)、editor [52748342741](https://github.com/lhc-up/question-kit/actions/runs/52748342741)、wj-ui [52882461914](https://github.com/lhc-up/question-kit/actions/runs/52882461914)。
- alpha.1 完整 integrity：`wj-core` `sha512-p3aM/t6VAB9PoSq9Ifho4tB9z6niH7NMgXXyr1TwxZLbSDeP2YwdeZkAdlED1gX9Ij9qT8skBVGWveStm8i6nA==`；`editor` `sha512-cctKjGLt8DBdy8b6mku4nl8hVrR4pIjhLTeKFuFm5AEJIYnNhMZRt3N0ByMejIDuJSvnrt0eiuS5QvbuGk2RNw==`；`wj-ui` `sha512-UrcxPdgwpUqybysJZDnxd0FOrBOjKthXgjBkb/pY0illxCRjYB6BETbZIp+7WqfrGY4pI/6jpkpTnD5TD3zsvw==`。

根 `release:ready` 只检查本地条件，输出 externalChecks 提醒远程条件必须另行确认，不能用它宣称 Trusted Publisher 或 OIDC 实际发布链路已验证。

## GitHub 发布门禁

发布变更先推送分支并等待 `CI / verify`，通过后再合并 main。发布 workflow 只从 main 手动触发；`npm-release` environment 当前限制 main 并要求 `lhc-up` 审批。main 分支保护与必需状态检查仍需在 GitHub 仓库设置中完成。

## 首发与 OIDC 验证结果

1. 已完成：从 GitHub Actions 依次以 `bootstrap-token` 发布 `wj-core`、`editor`、`wj-ui` 的 `0.0.1-alpha.0`。UI 依赖两个提供方的精确首发版本，因此顺序固定。
2. 已完成：三个包均按公共 npm 精确版本重装，核对来源、版本、完整 integrity、公开入口和最小消费；随后创建完整包名 tag 和 GitHub prerelease。
3. 已完成：三个包分别配置 Trusted Publisher（owner `lhc-up`、repository `question-kit`、workflow `release.yml`、environment `npm-release`）。
4. 已完成：三个包均以默认 `oidc` 模式发布 `0.0.1-alpha.1`；每次 workflow 的完整验证、精确 registry artifact 和最小消费者检查均通过。bootstrap token 首发不计作 OIDC 验证。
5. 待完成：从 GitHub environment 删除 `NPM_BOOTSTRAP_TOKEN`，并在 npm 撤销对应短期 token。之后正常发布使用 Trusted Publisher。

本次首发使用了 GitHub environment 中的 `NPM_BOOTSTRAP_TOKEN`。只有在三个包的 Trusted Publisher OIDC 发布验证完成后，才移除该 secret 并撤销对应 npm token；不要将令牌值写入仓库文件、命令行参数或聊天内容。

## 首次 public onboarding 结果（已完成）

首发前的 public onboarding 已完成：

- 确认 npm `liyun-fe` 命名空间的所有权及实际账号权限；GitHub `lhc-up` 身份不自动提供 npm 权限。
- 确认公司批准的许可证及实际 LICENSE、NOTICE 文件；本次已确认并采用 MIT。
- 为当前待发布包设置正式规划版本、`private: false` 和 `publishConfig.registry/access`，公共源为 `https://registry.npmjs.org/`，access 为 `public`。
- 同步 lockfile、产物文件清单、依赖许可证策略和 onboarding 专用检查，再将三个包切换为可公开发布配置。
- 更新 changelog、Changeset 和真实包依赖版本；UI 需要的 Core/Editor 版本先完成发布。
- 按最新 npm 指引完成首次包创建/发布身份准备，再分别配置三个包的 Trusted Publisher。首次引导不能假装已有 npm 包级配置。

三个包的 bootstrap token 首发和 OIDC alpha.1 发布均已实测通过。唯一剩余清理是删除 GitHub environment 中的 bootstrap secret，并在 npm 撤销对应短期 token。

## OIDC 配置

每个 npm 包的 Trusted Publishing 已按以下值配置并通过实际 OIDC 发布验证：

| 字段 | 值 |
|---|---|
| GitHub owner | `lhc-up` |
| Repository | `question-kit` |
| Workflow filename | `release.yml` |
| Environment | `npm-release` |

使用 GitHub 托管 runner，workflow 的发布 job 具备 `id-token: write`。npm Trusted Publisher 创建后应在 2 天内成功完成一次 workflow 发布来验证绑定。之后不在仓库保存长期 npm 写入 Token；不要将 scope 映射到 GitHub Packages 或其他 registry。实际支持范围以 [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) 为准。

同一个 workflow 可以服务三个包，但每个包分别授权。当前发布使用受保护的手动 workflow_dispatch；变更审查与版本准备先由 PR 完成，普通 PR 不触发发布。

## 发布结果与失败处理

每个包发布前通过完整 verify 和消费者验证。首发后已按精确版本和 integrity 在公共 npm 完成公共 tarball 重装验证，再创建对应包 tag/GitHub prerelease。当前 workflow 本身只执行到精确产物验证，不自动创建 tag/release；首发的 tag/release 已在验收通过后创建。

发布失败或超时后，先核对 registry 是否已经存在该版本及 integrity，不覆盖同版本、不盲目 unpublish。提供方成功而 UI 失败时，保留已经发布的提供方版本，仅处理失败包。

## 历史目录映射

| 迁移前 | 当前 |
|---|---|
| `wj-core/` | `packages/wj-core/` |
| `editor/` | `packages/editor/` |
| `wj-ui/` | `packages/wj-ui/` |
| 规划仓 | monorepo 根目录中的 docs、openspec 与根工具 |

原独立仓、sources 和本机工具目录不进入新 GitHub 提交。不要使用 `git push --mirror` 或 `--all` 上传无关分支与本地工作记录。
