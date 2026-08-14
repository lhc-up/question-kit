## Purpose

定义三个目标包仓库可被独立开发、验证和发布所需的仓库边界与统一工程入口，使后续能力建立在真实且互不穿透的包边界上。

## ADDED Requirements

### Requirement: 三个目标仓保持独立 Git 边界
系统 MUST 在规划仓根目录提供 `wj-core`、`editor`、`wj-ui` 三个独立 Git 仓库；规划仓 MUST 忽略这些目录，且不得把它们记录为普通目录、gitlink、submodule 或 workspace 成员。对应需求：`P0S1-R001`。

#### Scenario: P0S1-SC001 独立仓边界可验证
- **WHEN** 检查规划仓索引、Git 配置和三个目标目录
- **THEN** 三个目标目录分别拥有自己的 Git 元数据，规划仓不跟踪其内容且不存在 submodule、gitlink 或 workspace 关系

### Requirement: 每仓提供统一工程基线
每个目标仓 MUST 具备冻结设计规定的目录、文档、独立 lockfile、Node/npm 基线和统一脚本入口；`test` 与 `verify` MUST 非 watch，`test:watch` MUST 只服务本地开发。对应需求：`P0S1-R002`。

#### Scenario: P0S1-SC002 仓库脚手架完整
- **WHEN** 在任一目标仓执行基线检查并读取其 manifest 与 lockfile
- **THEN** 约定目录和文件存在，Node/npm 版本被精确记录，且 lint、typecheck、test、test:watch、build、verify 脚本职责一致
