## Purpose

为问卷、试题、富文本三包提供同一 Git 仓库中的可审查交付方式，保留包的公开边界、独立版本和真实产物验收，并明确 GitHub 初始化与 npm 正式发布之间的条件差异。

## ADDED Requirements

### Requirement: 单仓三包保持历史与包边界
系统 SHALL 在同一 Git 仓库跟踪 packages/* 三包源码，保留原三个 HEAD 的历史可达性，且不得引入 gitlink、嵌套 .git 或跨包源码消费。

#### Scenario: 导入已有实现
- **WHEN** 完成三包迁移
- **THEN** 三个原 HEAD 都是新 HEAD 的祖先，三包可按原公开入口独立构建和验收

### Requirement: 根入口可重现包级验证
系统 SHALL 提供按独立 lockfile 安装与顺序执行三包测试、构建和完整校验的根命令，并传播失败退出码。包级 Git 检查 SHALL 仅处理当前包的文件。

#### Scenario: 干净克隆后验证
- **WHEN** 使用规定 Node/npm 安装依赖并运行根验证
- **THEN** 不依赖原独立仓或残留构建产物，任一包失败时停止并返回非零

#### Scenario: 其他包发生修改
- **WHEN** 只修改另一个包的文件
- **THEN** 当前包的 Changeset 和 API 检查不把该文件归为本包变更

### Requirement: 包元数据与独立发布标识一致
系统 SHALL 将同一个 GitHub 仓库和准确子目录写入每个包的 repository 元数据，并在 tarball 中保留。独立版本的 Git tag SHALL 包含完整包名。

#### Scenario: 关联个人 GitHub 仓库
- **WHEN** 配置 git@github.com:lhc-up/question-kit.git
- **THEN** 三包指向同一仓库并分别记录 packages/* 子目录，scope 保持 @liyun-fe

### Requirement: 发布前置条件必须真实满足
系统 SHALL 阻止私有、未规划版本、未获许可或无公共发布配置的包进入 npm 发布，并保留对外部身份及权限的独立确认。普通 PR 不得发布；正式工作流 SHALL 使用 main 上受保护的手动 OIDC 流程。

#### Scenario: GitHub 已创建但 npm 尚未就绪
- **WHEN** 三包仍为 private、0.0.0 或 UNLICENSED
- **THEN** 发布预检返回非零并列出阻塞项，不把远程仓库存在视为 npm 权限已验证
