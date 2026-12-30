# Monorepo GitHub 准备实施计划

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** 准备可推送到个人 GitHub 仓库的 monorepo，并保留三个独立 npm 包及完整历史。

**Architecture:** 以规划仓为根，将三包完整历史导入 `packages/*`；根级编排复用各包独立 lockfile 和验收流程。发布配置通过统一的仓库地址工具维护，发布门禁保留真实外部阻塞。

**Tech Stack:** Git subtree、Node 24.19.0、npm 11.17.0、现有 TypeScript/Rollup/Vitest/Changesets、GitHub Actions OIDC。

## 任务 1：安全导入

1. 检查规划仓和三包工作区干净，建立隔离 worktree。
2. 保存原仓 HEAD 和 tracked 文件清单，导入三个完整历史，不使用 squash。
3. 验证三个旧 HEAD 均为新 HEAD 的祖先，目录内容一致，无 gitlink 或子 `.git`。

## 任务 2：根工具与配置

文件：根 `package.json`、`package-lock.json`、`.gitignore`、`.nvmrc`、`scripts/`、`tests/`、`config/`。

1. 先为仓库 URL 解析、元数据同步、按包路径隔离和发布前置条件编写 Node 测试并运行 RED。
2. 实现跨平台根命令、仓库配置和检查工具，运行 GREEN。
3. 保留各包 lockfile、私有发布保护与现有公开 API。

## 任务 3：适配包级治理

文件：`packages/*/scripts/check-foundation.mjs`、`check-changeset.mjs`、`check-api-compatibility.mjs`、release 配置及相关现有检查、`pack.mjs`。

1. 对嵌套仓库路径和独立发布 tag 建立失败断言。
2. 修正 Git diff/show 路径、包名 tag、消费者 manifest 的仓库元数据。
3. 执行各包测试、类型检查、构建、package smoke 以及完整 verify。

## 任务 4：GitHub 工作流与说明

文件：`.github/workflows/ci.yml`、`.github/workflows/release.yml`、`README.md`、`docs/05-GitHub与npm发布准备.md`、当前架构和基建文档。

1. 配置 Linux CI 和只允许手动触发的受保护发布流程。
2. 说明个人账号仓库、占位地址替换、npm 组织权限、OIDC、许可证与初次发布的真实前置条件。
3. 更新当前仓库拓扑和路径说明，保留历史记录。

## 任务 5：最终验证与交付

1. 运行根测试与三包完整 verify，记录实际结果及尚存外部阻塞。
2. 审查待提交文件和 Git 历史，确认没有业务快照、凭据、依赖、构建产物或 gitlink。
3. 交付可审查的本地分支、准确目录和创建空 GitHub 仓库后的命令，不创建远程仓库或执行 npm 发布。
