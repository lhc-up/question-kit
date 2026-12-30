# Monorepo 与 GitHub 准备验证

日期：2026-12-30。工具链：Node 24.19.0、npm 11.17.0。远程目标：`git@github.com:lhc-up/question-kit.git`。

## 迁移与范围

- 规划仓起点：`b2162c1`。
- 非 squash 导入：Core `cdf6ba0`、Editor `3643198`、UI `dead80e`；三个原 HEAD 均已通过 `git merge-base --is-ancestor <head> HEAD`。
- 导入提交：`5560c3b`、`7d4d15b`、`661a304`，保留原提交和作者历史。
- 三包源码位于 `packages/*`，没有 gitlink 或子 `.git`，业务 `src` 未修改。
- 原本地独立仓保留；本轮未执行远程 push、GitHub release 或公共 npm 发布。yalc 检查仅使用临时本地 store。
- 实现提交 `4fbf771` 已同步主工作目录的 `main`，原 `develop` 分支保留迁移前停点；主目录按三个原 lockfile 完成新的根安装与 bootstrap。

## 实际验证结果

| 检查 | 结果 |
|---|---|
| 三包现有测试 | Core 117 / Editor 100 / UI 5，全部通过 |
| 根迁移回归 | 11 项通过，0 失败 |
| 根 `npm run verify` | 退出码 0，完成三包完整门禁 |
| Vue 2.6 + webpack 4 | 实际 tarball 构建与 Chromium 渲染通过 |
| Vue 2.7 + webpack 4 | 实际 tarball 构建与 Chromium 渲染通过 |
| Vue 3 + webpack 5 | 实际 tarball 构建与 Chromium 渲染通过 |
| 新增工程脚本后的针对性复验 | 三包 lint、format、Changeset 策略/行为、API compatibility 均退出 0 |
| GitHub workflow YAML | 两份文件均成功解析 |
| OpenSpec | `openspec validate migrate-to-monorepo --strict` 通过 |
| 发布阻塞检查 | 三包均按预期返回未就绪，private/版本/许可证/publishConfig 保护保留 |

完整门禁之后，审查补充了删除/跨包移动检测、临时 Changesets 状态计算和故障注入 clone 适配；这些改动均已执行对应 RED/GREEN 回归及上述针对性复验。没有将尚未运行的远程 Linux CI 标记为通过。

根回归覆盖：SSH/HTTPS 仓库地址、非法地址、元数据子目录、发布阻塞、包级 Git 路径、跨包修改隔离、删除、跨包移动、删除 changeset、无本地 main 且 changeset 未暂存的 detached checkout，以及真正克隆共享仓库后的副本隔离。

## 真实 tarball

| 包 | 文件数 | SHA-512 integrity |
|---|---|---|
| `@liyun-fe/wj-core` | 6 | `sha512-FnSbA7LLJiGYHstkAzuRPyZITWA3rwIG+uCAGTa5G20Lxw5ZWI5K4F9Q6vGi3Meb6w2zSPLDepLPY9ef5YhU7g==` |
| `@liyun-fe/editor` | 67 | `sha512-3paSrkYFZqpFG4aFUsCrTvbXchU96+WC2Wa+yr+/5Lb4af9q3YGChukvoXF73pf797W7C6ZsritM+Efc/hbFeg==` |
| `@liyun-fe/wj-ui` | 17 | `sha512-pIA7vMToZh+TNko+Bz+XcvUcAyX051OKzxsRfjsCrK9AMrLwx0ILhxUPDYIDFCXNuhHZ9098ZtJm9yk0gFv7UA==` |

这些 tarball 的 repository 元数据指向 `lhc-up/question-kit` 及各自 packages/* 子目录。消费者报告在验证 worktree 的 `packages/wj-ui/.artifacts/consumer-fixtures.json`；完整门禁日志在 `.artifacts/monorepo-verify.log`。生成文件不随仓库发布。

## 审查与外部条件

独立只读审查发现的包级删除/跨包迁移和故障注入 clone 问题已修正；detached checkout 的 Changesets 状态计算已用临时独立仓解决，既不修改真实 refs/index/config，也保留未暂存 changeset 的校验。

最终复审已关闭，没有剩余 Critical/Important 问题。复审方独立复跑相关五项 Git 场景，结果为 5/5 通过。

尚需外部确认：实际远程 Linux CI、分支/environment 保护、npm scope 发布权限、公司许可证以及 npm 三包的 Trusted Publisher/首次引导。当前发布工作流会在这些本地前置条件未满足时停止。完整故障注入场景集未在本轮重复运行；改动的 clone 和路径行为由针对性真实 Git 回归验证。
