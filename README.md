# question-kit

问卷与试题组件库：包含框架无关的作答引擎、通用富文本编辑器和 Vue 题型界面。

仓库：[lhc-up/question-kit](https://github.com/lhc-up/question-kit)。一个 Git 仓库维护三个独立 npm 包，包名、版本和发布节奏分别管理。

| 目录 | npm 包 | 职责 |
|---|---|---|
| `packages/wj-core` | `@liyun-fe/wj-core` | 试卷、题目、答案、规则、进度和快照 |
| `packages/editor` | `@liyun-fe/editor` | 通用富文本、Vue 2/3 绑定及按需能力 |
| `packages/wj-ui` | `@liyun-fe/wj-ui` | 题型界面、题目外壳和富文本交互适配 |
| `docs` / `openspec` | — | 当前设计、测试契约和实施记录 |

## 开发

使用 Node **24.19.0**、npm **11.17.0**。切换 Node 只影响当前终端即可，无需修改机器的默认版本。

```sh
npm ci
npm run bootstrap
npm run test:packages
npm run verify
```

根 `npm ci` 安装编排包；`bootstrap` 按各包独立 lockfile 安装依赖。首轮迁移保留包级锁文件和隔离消费，未启用 npm workspaces。每个包原有的 `npm run verify` 仍可在该包目录单独运行。

首次运行浏览器消费者检查前，在 `packages/wj-ui` 执行 `npx --no-install playwright install chromium`。Linux CI 使用 `--with-deps` 安装浏览器系统依赖。

```sh
npm run build
npm run pack
npm run playground -- wj-core
npm run playground -- editor
npm run playground -- wj-ui
```

三个 Playground 默认分别为 `http://localhost:8001/playground/`、`8002/playground/`、`8003/playground/`，在不同终端启动。

## GitHub 初始化

远程仓库：`git@github.com:lhc-up/question-kit.git`。推送和 PR 会运行 CI；npm 发布通过 `Release` 工作流单独手动触发。

迁移结果提交并验证后，在迁移分支所在目录推送为远程 `main`：

```sh
git remote -v
git push -u origin HEAD:main
```

推送前确认 remote 指向上述地址。之后在 GitHub 配置主分支保护和必需的 `CI / verify` 状态检查；首次远程 CI 的真实结果不由本地验证代替。

后续仓库地址变化时，统一更新元数据：

```sh
npm run repository:configure -- --url git@github.com:lhc-up/question-kit.git
```

## 发布准备

三个包已发布 MIT 许可的 `0.0.1-alpha.1` 公开候选版本；Trusted Publisher/OIDC 发布、公共 npm 精确 tarball 校验和最小消费者安装均已通过。

```sh
npm run release:ready
```

该命令检查本地版本、许可证和发布配置。后续发布仍通过 GitHub Actions 的受保护 environment 执行，详见 [GitHub 与 npm 发布准备](docs/05-GitHub与npm发布准备.md)。

## 边界与历史

Core 不依赖 Vue、DOM、Editor 或 UI；通用 Editor 不依赖题目业务。跨包正式验收只消费真实 tarball 和公开入口。

三个原仓库使用非 squash Git subtree 导入，保留原提交历史；后续开发使用 `packages/*`。本机原独立仓与旧业务资料已统一归档到 `.migration-backups/legacy-2026-12-30/`，不随新仓上传。

历史文档中的根目录 `wj-core/`、`editor/`、`wj-ui/` 对应迁移后的 `packages/*`；旧仓副本位于归档目录下的同名子目录。文档中的 `sources/` 证据路径在本机对应 `.migration-backups/legacy-2026-12-30/sources/`，仍用于旧行为对照与后续宿主接入验证。

进入设计或实现前，阅读 [项目说明](docs/00-说明.md)、[当前进度](docs/00-当前进度.md) 和对应阶段设计。历史 evidence 与已归档 OpenSpec 保留当时的原始事实。
