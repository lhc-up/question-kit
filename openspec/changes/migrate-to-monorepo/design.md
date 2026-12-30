## Context

参见 proposal.md。现有三个包已经有独立 lockfile、隔离 fixture、包产物门禁和公开 API；规划仓另有完整设计与实施记录。

## Goals / Non-Goals

**Goals:** 将已确认的单仓三包组织落地，为个人 GitHub 仓库准备可审查、可验证的初始内容。

**Non-Goals:** 不改业务实现、不统一版本、不合并依赖锁、不执行远程推送、不解除许可证或 npm 权限阻塞。

## Decisions

- 使用非 squash subtree，兼顾提交历史和普通包目录；不采用会隐藏源码的嵌套 Git 或 gitlink。
- 保留各包独立安装，根脚本只编排；后续如统一锁文件，另行验证依赖隔离与消费者矩阵。
- Git 检查显式区分仓库根相对路径、包相对路径与历史对象路径，避免 sibling 变更污染。
- 包名继续使用 @liyun-fe；GitHub 个人 owner 为 lhc-up，包名和仓库名不绑定。
- 发布工作流接入 OIDC 和受保护 environment，预检保留 private/UNLICENSED 阻塞；未来 public onboarding 必须同时调整已有 onboarding 专用断言与文件清单。

## Risks / Trade-offs

- 历史文档保留旧目录 → 在当前说明中写明路径映射与本次已授权的拓扑修订。
- 三包工程配置仍有重复 → 首轮保留已有验收路径，避免把工具链合并混入仓库迁移。
- Linux CI、SSH 权限、npm 权限和许可证尚需外部状态 → 本地验证不替代远程确认，不自动 push/publish。

## Migration Plan

隔离 worktree 导入并验证三个旧 HEAD，补齐根工具和 GitHub 元数据，运行三包门禁及审查，提交本地迁移分支，供用户推送 HEAD:main。原独立仓保留，历史导入不改写原提交。
