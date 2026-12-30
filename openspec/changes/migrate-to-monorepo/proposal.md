## Why

Core、Editor、UI 正在共同演进，独立 Git 仓库增加跨包联调、提交审查和 GitHub 初始化成本。项目负责人已确认单仓三包，并建立个人 GitHub 仓库 `lhc-up/question-kit`。

## What Changes

- **BREAKING**：实现路径从三个根目录独立 Git 仓改为同仓 `packages/*`；完整保留原历史，npm 包名和公共 API 不变。
- 提供根级编排、GitHub 元数据配置、Linux CI 与受保护的手动 OIDC 发布工作流。
- 修正包级 Git 路径范围、独立版本 tag 和发布包仓库元数据。
- 保留独立 lockfile、包产物验收与现有发布保护，不执行远程推送或 npm 发布。

## Capabilities

### New Capabilities

- `monorepo-delivery`：同仓包隔离、历史保留、根命令、仓库元数据及受保护发布准备。

### Modified Capabilities

无。既有七个 Core 运行时 capability 的公共行为不变；已完成 Step 1 change 保留历史事实。

## Impact

影响 Git 拓扑、三包工程脚本、当前有效基建设计、根开发入口和 GitHub 工作流。不修改业务源代码、题型契约、npm scope、Vue 消费矩阵或真实包验收方式。
