# 05 GitHub 与 npm 发布准备

日期：2026-12-30。当前仓库：`git@github.com:lhc-up/question-kit.git`。

## 已确认的仓库契约

GitHub 使用个人账号 `lhc-up`，仓库名为 `question-kit`；npm 继续使用 `@liyun-fe` scope。两个平台的账号、组织、权限和可见性分别管理，个人 GitHub 仓库不要求将 npm 包改成个人 scope。

当前采用一个 Git 仓库、三个独立 npm 包，目录为 `packages/wj-core`、`packages/editor`、`packages/wj-ui`。三包的职责、独立版本、公开入口、依赖方向和真实 tarball 验收保持不变。根脚本统一编排，首轮保留各包独立 lockfile，不合并依赖锁或使用 workspace 软链接替代消费验收。

这项已获授权的拓扑修订替代旧设计中“三个独立 Git 仓、父仓忽略”的要求。历史日期记录、evidence 和归档 OpenSpec 保留原始事实，不代表当前目录要求。

## 当前本地准备

- 根 README、Node/npm 基线、安装/测试/构建/校验入口及 GitHub 元数据配置工具。
- 三个完整历史通过非 squash subtree 导入；原仓 HEAD 均在迁移分支历史中可达。
- 三包 repository 元数据指向同一 GitHub URL，directory 分别定位各包；真实 tarball 保留这些元数据。
- 独立 tag 格式为 `<完整包名>@<版本>`，例如 `@liyun-fe/editor@0.0.1-alpha.0`。
- Linux CI 配置在 `.github/workflows/ci.yml`。普通 PR 和 main/develop 推送只校验，不发布。
- `.github/workflows/release.yml` 只允许 main 上手动选择一个包，经 `npm-release` environment 后执行发布准备检查。

根 `release:ready` 只检查本地条件，输出 externalChecks 提醒远程条件必须另行确认，不能用它宣称 npm 权限或 OIDC 已验证。

## GitHub 创建后需要操作的事项

1. 在迁移 worktree 审查提交，确认 origin 为 `git@github.com:lhc-up/question-kit.git`，执行 `git push -u origin HEAD:main`。
2. 等待 `CI / verify` 的真实 Linux 运行结果；配置主分支保护、必需状态检查与适合当前账号和仓库可见性的审核规则。
3. 正式发布前创建 GitHub environment `npm-release`，限制为 main，并配置账号套餐支持的审批规则。若套餐不支持所需保护，不得宣称受保护发布条件已成立。
4. 只有真实确认当前 npm 账号对 `@liyun-fe` 及对应包有发布权限后，才在该 environment 设置变量 `NPM_SCOPE_PUBLISH_VERIFIED=true`。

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

在每个 npm 包的 Trusted Publishing 设置中，分别填写：

| 字段 | 值 |
|---|---|
| GitHub owner | `lhc-up` |
| Repository | `question-kit` |
| Workflow filename | `release.yml` |
| Environment | `npm-release` |

使用 GitHub 托管 runner，workflow 的发布 job 具备 `id-token: write`。不在仓库保存长期 npm 写入 Token；不要将 scope 映射到 GitHub Packages 或其他 registry。实际支持范围和首次引导过程以 [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) 为准。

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
