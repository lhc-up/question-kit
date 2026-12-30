# 05 GitHub 与 npm 发布准备

日期：2026-12-30。当前仓库：`git@github.com:lhc-up/question-kit.git`。

## 已确认的仓库契约

GitHub 使用个人账号 `lhc-up`，仓库名为 `question-kit`；npm 继续使用 `@liyun-fe` scope。两个平台的账号、组织、权限和可见性分别管理，个人 GitHub 仓库不要求将 npm 包改成个人 scope。

当前采用一个 Git 仓库、三个独立 npm 包，目录为 `packages/wj-core`、`packages/editor`、`packages/wj-ui`。三包的职责、独立版本、公开入口、依赖方向和真实 tarball 验收保持不变。根脚本统一编排，首轮保留各包独立 lockfile，不合并依赖锁或使用 workspace 软链接替代消费验收。

这项已获授权的拓扑修订替代旧设计中“三个独立 Git 仓、父仓忽略”的要求。历史日期记录、evidence 和归档 OpenSpec 保留原始事实，不代表当前目录要求。

## 当前准备状态

- 根 README、Node/npm 基线、安装/测试/构建/校验入口及 GitHub 元数据配置工具。
- 三个完整历史通过非 squash subtree 导入；原仓 HEAD 均在迁移分支历史中可达。
- 三包 repository 元数据指向同一 GitHub URL，directory 分别定位各包；真实 tarball 保留这些元数据。
- 独立 tag 格式为 `<完整包名>@<版本>`，例如 `@liyun-fe/editor@0.0.1-alpha.0`。
- Linux CI 配置在 `.github/workflows/ci.yml`。普通 PR 和 main/develop 推送只校验，不发布。
- `.github/workflows/release.yml` 只允许 main 上手动选择一个包，经 `npm-release` environment 后执行完整验证和精确产物检查；OIDC 是默认认证方式，首次创建包可显式选择 bootstrap token。
- GitHub Actions 已在 `698fcb9` 的 Linux runner 上通过 `CI / verify`。npm 账号 `lhc-up` 已确认为 `@liyun-fe` owner；GitHub `npm-release` environment 已限制 main、配置本人审批，并设置 scope owner 核验变量。
- 三包已本地准备为 `0.0.1-alpha.0`，许可证选为 MIT。根命令 `npm run release:version -- <wj-core|editor|wj-ui>` 使用真实 Changesets 处理独立包历史和 alpha 预发布状态。
- 首发用的 `NPM_BOOTSTRAP_TOKEN` 已存入 GitHub environment secret；令牌值仅由 GitHub Actions 注入发布步骤。

根 `release:ready` 只检查本地条件，输出 externalChecks 提醒远程条件必须另行确认，不能用它宣称 Trusted Publisher 或 OIDC 实际发布链路已验证。

## GitHub 发布门禁

发布变更先推送分支并等待 `CI / verify`，通过后再合并 main。发布 workflow 只从 main 手动触发；`npm-release` environment 当前限制 main 并要求 `lhc-up` 审批。main 分支保护与必需状态检查仍需在 GitHub 仓库设置中完成。

## 首发与 OIDC 验证顺序

1. 合并已验证的发布准备变更后，从 GitHub Actions 依次以 `bootstrap-token` 发布 `wj-core`、`editor`、`wj-ui` 的 `0.0.1-alpha.0`。UI 依赖两个提供方的精确首发版本，所以顺序固定。
2. 三包都创建后，分别在 npm 包设置中添加 Trusted Publisher：owner `lhc-up`、repository `question-kit`、workflow `release.yml`、environment `npm-release`，并允许 workflow 直接 `npm publish`。
3. 用 Changesets 生成 `0.0.1-alpha.1`，再以默认 `oidc` 模式发布并验证三个包。只有后续发布成功，才能记为 OIDC 已验证；bootstrap token 的首发成功本身不证明 OIDC。
4. OIDC 验证完成后，从 GitHub environment 删除 `NPM_BOOTSTRAP_TOKEN`，并在 npm 撤销该短期 token。之后所有正常发布均使用 Trusted Publisher。

首次创建 npm 包需要 bootstrap token，因为 npm 尚无包记录可供 Trusted Publisher 绑定。该 token 只用于首次 alpha 创建，设置最短有效期、仅限 `liyun-fe` scope、允许创建/发布并绕过 2FA；不要写入仓库文件、命令行参数或聊天内容。

## npm 首次发布前的阻塞

当前三包保留 `private: true`、`version: 0.0.0`、`license: UNLICENSED`。这些是已有的发布保护，不因 GitHub 仓库已建立而解除。

首次 public onboarding 是独立发布准备步骤，必须同时完成：

- 确认 npm `liyun-fe` 命名空间的所有权及实际账号权限；GitHub `lhc-up` 身份不自动提供 npm 权限。
- 确认公司批准的许可证及实际 LICENSE、NOTICE 文件，不默认选用 MIT。
- 为当前待发布包设置正式规划版本、`private: false` 和 `publishConfig.registry/access`，公共源为 `https://registry.npmjs.org/`，access 为 `public`。
- 同步 lockfile、产物文件清单、依赖许可证策略和现有 onboarding 专用检查。当前检查仍有对私有/UNLICENSED 状态的明确断言，不能只改 manifest 后强行发布。
- 更新 changelog、Changeset 和真实包依赖版本；UI 需要的 Core/Editor 版本先完成发布。
- 按最新 npm 指引完成首次包创建/发布身份准备，再分别配置三个包的 Trusted Publisher。首次引导不能假装已有 npm 包级配置。

发布工作流已提供 OIDC 接线，但在这些条件完成前，预检会拒绝继续；它不是“当前已能发布”的证明。

## OIDC 配置

每个 npm 包首发后，在 Trusted Publishing 设置中分别填写：

| 字段 | 值 |
|---|---|
| GitHub owner | `lhc-up` |
| Repository | `question-kit` |
| Workflow filename | `release.yml` |
| Environment | `npm-release` |

使用 GitHub 托管 runner，workflow 的发布 job 具备 `id-token: write`。npm Trusted Publisher 创建后应在 2 天内成功完成一次 workflow 发布来验证绑定。之后不在仓库保存长期 npm 写入 Token；不要将 scope 映射到 GitHub Packages 或其他 registry。实际支持范围以 [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) 为准。

同一个 workflow 可以服务三个包，但每个包分别授权。当前发布使用受保护的手动 workflow_dispatch；变更审查与版本准备先由 PR 完成，普通 PR 不触发发布。

## 发布结果与失败处理

发布前必须通过本次提交的三包完整 verify 和消费者验证。发布后按精确版本和本地 tarball integrity 在公共 npm 重装验证；通过后再创建对应包 tag/GitHub release。当前工作流只执行到精确产物验证，不自动创建 tag/release。

发布失败或超时后，先核对 registry 是否已经存在该版本及 integrity，不覆盖同版本、不盲目 unpublish。提供方成功而 UI 失败时，保留已经发布的提供方版本，仅处理失败包。

## 历史目录映射

| 迁移前 | 当前 |
|---|---|
| `wj-core/` | `packages/wj-core/` |
| `editor/` | `packages/editor/` |
| `wj-ui/` | `packages/wj-ui/` |
| 规划仓 | monorepo 根目录中的 docs、openspec 与根工具 |

原独立仓、sources 和本机工具目录不进入新 GitHub 提交。不要使用 `git push --mirror` 或 `--all` 上传无关分支与本地工作记录。
