# Monorepo 与 GitHub 初始化设计

日期：2026-12-30。状态：依据本次会话已确认的方向实施。

## 已确认决定

- 使用一个 GitHub 仓库管理代码，Core、Editor、UI 继续作为三个独立 npm 包。
- GitHub 仓库归个人账号，已确认为 `git@github.com:lhc-up/question-kit.git`。
- npm 包名继续为 `@liyun-fe/wj-core`、`@liyun-fe/editor`、`@liyun-fe/wj-ui`。GitHub 账号归属与 npm scope 分别管理。
- 三包职责、公开接口、依赖方向、Vue 消费矩阵、独立版本和真实 tarball 验收不变。
- 正式发布采用 GitHub Actions OIDC；npm scope 权限、许可证和远程配置仍须真实确认。

## 目录与历史

规划仓作为 monorepo 的历史基础，三包分别导入 `packages/wj-core`、`packages/editor`、`packages/wj-ui`。使用不 squash 的 Git subtree 导入，保留原提交及作者信息。原独立仓不删除、不覆盖。业务快照 `sources/`、本机工具目录、依赖和构建结果不进入新提交。

## 工具链

首轮保留各包独立 lockfile 和现有工具链，通过根级 Node 脚本提供安装、测试、构建和完整校验入口。此方式是 monorepo，但不启用 npm workspace 软链接和锁文件合并；它能复用已验收的隔离构建与包消费流程，后续如需统一依赖再单独迁移。

修正 Git 检查在嵌套包目录中的路径范围，保证一个包的 changeset/API 检查不会混入其他包或根文档。Git tag 改为 `<package-name>@<version>`，避免独立版本在同仓重名。

## GitHub 与发布准备

- 根 README 说明目录、命令、公开包名及创建空 GitHub 仓库后的推送步骤。
- 增加平台无关的仓库地址配置工具，一次设置根仓与三包元数据，并写入 monorepo 子目录定位。
- GitHub CI 在 Linux/Node 24.19.0/npm 11.17.0 下执行现有完整门禁。
- 提供手动触发的发布工作流和发布准备检查；检查只在全部条件满足时允许继续，普通 PR 不发布。
- 三包保留 `private: true`、`0.0.0`、`UNLICENSED`，不猜测公司许可证、不替用户宣称 npm 权限已就绪。
- 发布产物保留 repository 元数据，并验证真实依赖、公开入口与文件清单。

## 文档治理与验证

更新当前有效说明、总体架构、基建设计和追踪入口；保留历史 evidence、已归档 change 及历史停点的原始记录，新增迁移说明明确新旧路径关系。

验证覆盖 Git 历史可达性、无 gitlink/嵌套 Git、配置工具的错误输入和幂等性、按包 Git 路径隔离、发布 tag、三包现有测试/构建/验包及完整 verify。外部阻塞与本地验证结果分别记录。
