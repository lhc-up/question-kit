## Purpose

定义三个独立包在持续开发、质量验证、版本演进和发布准备中的共同治理契约，使本地证据与外部平台状态都可审计且不被夸大。

## ADDED Requirements

### Requirement: 三包保持独立版本与发布通道
三个包 MUST 独立维护 SemVer、changelog、tag 和发布节奏；初始稳定版前使用 `alpha`，稳定版后可使用 `rc`，稳定发布使用 `latest`，不得引入未确认的 `beta` 通道。对应需求：`P0S1-R010`。

#### Scenario: P0S1-SC010 版本状态机拒绝非法通道
- **WHEN** 在临时仓库副本中模拟 alpha、rc、latest 和 beta 版本流程
- **THEN** 已允许通道按各仓独立变化并更新 changelog，beta 或不符合阶段的通道被发布前检查阻断

### Requirement: 跨包契约由提供方先交付
Core 或 Editor 公共契约变化时，提供方 MUST 先形成通过完整门禁的可安装版本，UI 才能升级正式依赖并执行三包联合验证；不得通过源码穿透模拟未交付契约。对应需求：`P0S1-R011`。

#### Scenario: P0S1-SC011 跨包升级按依赖顺序执行
- **WHEN** UI 需要消费一个尚未进入可安装 Core 或 Editor 产物的新契约
- **THEN** 联合流程在提供方产物就绪前阻断，产物就绪后仅通过正式版本或 tarball 完成 UI 升级与验证

### Requirement: 测试状态与回归记录保持真实
测试设计 MUST 支持持续追加稳定编号、来源、最小复现、首次失败版本和修复版本；pending、blocked、RED、GREEN 和跳过状态 MUST 如实记录，不得把外部条件缺失、假失败或未执行项目描述为通过。对应需求：`P0S1-R012`。

#### Scenario: P0S1-SC012 新失败进入持续回归库
- **WHEN** 开发或真实消费发现一个可归因到对应包的新失败场景
- **THEN** 该场景先获得最小复现和下一个稳定测试编号，再在修复后永久进入对应发布门禁，无法执行的外部项保持 blocked

### Requirement: 包质量检查形成统一门禁
三个包 MUST 对适用源码执行 lint、格式、类型、测试和构建检查，并对真实 tarball 执行 publint、全部公开声明的 TypeScript 5.0.4/开发版本双解析、模块图和 sourcemap 检查。对应需求：`P0S1-R013`。

#### Scenario: P0S1-SC013 包质量错误能够定位并阻断
- **WHEN** 分别注入 lint、格式、类型、声明、模块图或 sourcemap 错误
- **THEN** 对应检查以非零状态失败并指出所属层，未受影响的检查不得掩盖该结果

### Requirement: 依赖与许可证变化可审计
依赖变化 MUST 记录分类、必要性、体积、许可证和替代方案；实际安装图与 bundle 模块图 MUST 共同生成依赖和许可证清单，在线漏洞库或公司许可证规则不可用时 MUST 标为 blocked 而非通过。对应需求：`P0S1-R014`。

#### Scenario: P0S1-SC014 新依赖进入审计清单
- **WHEN** 任一包增加、删除、externalize 或内联一个依赖
- **THEN** 生成清单反映真实安装与 bundle 归属并包含审计元数据，缺失许可证或可用规则拒绝时阻断对应门禁

### Requirement: API 与消费者元数据来自真实产物
真实 tarball MUST 生成可比较的公共 API 基线，并包含与当前能力一致的 README、CHANGELOG 和法律状态；不得伪造仓库地址、许可证、支持渠道、历史版本或尚未交付能力。对应需求：`P0S1-R015`。

#### Scenario: P0S1-SC015 发布资料与 tarball 一致
- **WHEN** 从三个 tarball 提取 API、文件清单和消费者文档
- **THEN** 公开 API 与 exports/声明一致，文档示例只使用真实入口，未知元数据明确保持未知或 UNLICENSED 状态

### Requirement: 发布自动化保持仓库独立和凭据受控
三个仓 MUST 独立使用 Changesets/Release PR 维护版本；发布前 MUST 验证分支、clean tree、门禁、身份、2FA/权限和目标源，消费者 manifest 的 private/publishConfig 状态 MUST 与 onboarding 状态一致，任一仓失败不得伪装成跨仓事务回滚成功。对应需求：`P0S1-R016`。

#### Scenario: P0S1-SC016 发布保护拒绝不安全状态
- **WHEN** 在临时副本中模拟缺失 Changeset、脏工作树、错误分支、private 包或不可用凭据
- **THEN** 发布在产生远程副作用前失败；已通过本地逻辑与外部 blocked 项分别记录，其他仓状态不被错误改写

### Requirement: 本地门禁必须确定且跨平台
自动化门禁 MUST 非交互、有界、确定并使用跨平台 Node 编排；超时 MUST 终止完整进程树并安全清理，路径与端口 MUST 隔离，首次 Linux/远程能力验证前不得声称其已通过。完整临时负向样本 MUST 自证门禁覆盖。对应需求：`P0S1-R017`。

#### Scenario: P0S1-SC017 门禁在异常环境中保持可靠
- **WHEN** 在普通路径、带空格路径、非 ASCII 路径、并行运行和超时子进程场景中执行门禁及负向样本
- **THEN** 每次执行在有界时间内返回稳定结果、清理受控临时资源并传播首个真实失败，未实测的远程平台保持条件式状态
