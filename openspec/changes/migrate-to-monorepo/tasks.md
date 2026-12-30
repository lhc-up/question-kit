## 1. 仓库迁移

- [x] 1.1 创建隔离迁移 worktree 并记录已确认设计。
- [x] 1.2 非 squash 导入三包历史，验证原 HEAD 可达且没有 gitlink。
- [x] 1.3 建立 packages/* 目录及根编排入口，保留包级 lockfile。

## 2. 工程与发布准备

- [x] 2.1 为仓库地址、元数据、发布阻塞和嵌套 Git 路径编写并运行 RED/GREEN 测试。
- [x] 2.2 适配 Changeset/API 的包级路径、独立 tag 和 tarball repository 元数据。
- [x] 2.3 修正 Editor 干净目录测试入口的构建产物前置条件。
- [x] 2.4 提供 Linux CI 与受保护手动 OIDC 工作流，保持发布保护。
- [x] 2.5 同步当前设计、进度及首次推送/npm 外部配置说明。

## 3. 验证与交付

- [x] 3.1 完成三包完整 verify、tarball 和真实消费者验证并记录证据。
- [x] 3.2 完成独立代码审查并修复重要问题。
- [x] 3.3 提交本地迁移分支、核对 origin 和推送范围，交付准确操作入口。

远程 push、远程 Linux CI 实测、npm public onboarding 与实际 npm 发布属于后续外部操作，不作为本次本地准备的已完成事项。
