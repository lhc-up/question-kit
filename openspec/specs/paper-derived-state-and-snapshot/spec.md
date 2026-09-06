# paper-derived-state-and-snapshot Specification

## Purpose
定义 Paper/Page 从题目状态派生必答范围、进度和题号，并以显式原子命令管理运行时顺序、快照恢复和单一绝对时间基准。
## Requirements
### Requirement: P0S2-R011 统一参与和进度口径
Paper 和 Page MUST 使用相同口径计算有效必答范围和进度；隐藏、例题、说明及不可作答节点退出范围，非必答题只在开始作答后进入。

#### Scenario: 非必答题开始后清空
- **WHEN** 可见非必答题从未答变为已开始作答再被清空
- **THEN** 它依次退出、进入、再退出统计范围，Paper 与 Page 结果一致且比例始终有效

### Requirement: P0S2-R012 双序号分离
命题 `index` SHALL 原样保留并允许空或重复；`autoIndex` MUST 按当前可编号题目跨页连续派生，且身份、答案和规则不得依赖任一展示序号。

#### Scenario: 显隐改变自动题号
- **WHEN** 中间题目隐藏或重新显示
- **THEN** autoIndex 原子重算而 index 和稳定 ID 不变化

### Requirement: P0S2-R013 原子结构操作
运行时乱序和结构命令 MUST 保持节点集合、身份、答案及输入不可变，并且不得隐式删除说明或其他业务节点。

#### Scenario: 固定随机源乱序
- **WHEN** 调用统一 shuffle 同时启用多个范围并传入确定随机源
- **THEN** 按 page、question、option 顺序在一个副本中执行，结果可复现且节点无丢失或重复

### Requirement: P0S2-R014 整树快照恢复
PaperSnapshot MUST 以一棵树表达运行时结构和可恢复题内状态；只有 page/question ID 集合完全对应时恢复结构，其他状态按 ID 尽力恢复并诊断局部不匹配。

#### Scenario: 结构集合不匹配
- **WHEN** 快照与当前 Paper 的 page 或 question 集合不同
- **THEN** 当前结构保持不变，匹配的非结构状态仍按契约恢复，派生值统一重算

### Requirement: P0S2-R015 单一内部 Clock
每个 Paper MUST 只有一个内部 Clock，支持可选外部绝对时间基准，并且恢复旧快照或环境时钟波动不得使时间回退。

#### Scenario: 恢复旧时间戳快照
- **WHEN** 当前 Paper Clock 晚于被恢复快照 timestamp
- **THEN** 恢复后的当前时间和后续快照时间不回退

### Requirement: P0S2-R027 统一乱序和显式规则策略
Paper SHALL 只公开一个具有必填 page/question/option 开关的 shuffle；规则查询、删除和是否乱序由宿主显式选择，例题只按 isExample 在同级列表稳定前置。

#### Scenario: 有规则试卷主动乱序
- **WHEN** 宿主保留规则并调用 shuffle，同时排除部分题目的选项乱序
- **THEN** shuffle 不自动拒绝或删除规则，排除项只影响选项层，规则继续按稳定 ID 生效

