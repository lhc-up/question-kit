# cross-question-rule-runtime Specification

## Purpose
定义现有选项跨题规则的规范语义、冲突优先级、激活与取消、级联收敛，以及与 Question 内部状态隔离的事务执行边界。
## Requirements
### Requirement: P0S2-R009 历史规则单向清洗
Compatibility Adapter MUST 将历史 `show/visiable` 单向清洗为 `visible` 并保留 `target/visible/relate` 业务名称；规范模型和新输出不得产生历史字段。

#### Scenario: show 与 visiable 并存
- **WHEN** 同一目标同时存在 show 和 visiable
- **THEN** visiable 决定该目标，show 只补充未覆盖的 visible=true，输入与 raw 不被修改

### Requirement: P0S2-R010 完整规则闭包
规则运行时 MUST 支持 target、visible 和 relate 的激活、取消、冲突重聚合、多级级联、禁用答案清理和 HiddenAnswerPolicy，并在有界收敛后原子提交。

#### Scenario: 多级规则级联
- **WHEN** 一次答案变化依次改变目标可见性、禁用选项并清理后续答案
- **THEN** 运行时计算完整影响闭包，只提交最终稳定状态且不会无限执行

### Requirement: P0S2-R023 两套规则体系分离
跨题规则 SHALL 继续来自普通选项和启用的 otherOptionData；`ruleList/isMutualRule` MUST 作为多选题内部互斥原始数据保留，不得混入跨题规则。

#### Scenario: 输入同时包含两套规则
- **WHEN** 题目同时具有 option rules 与 ruleList
- **THEN** 只有 option rules 进入跨题规则图，ruleList 原样保留在 raw

### Requirement: P0S2-R024 optionLogic 精确范围
`optionLogic` MUST 只聚合同一多选来源、同一目标和相同 visible 值的选项规则组；不同来源题同类规则天然为 OR，最终优先级固定为 `target > 显示 > 隐藏 > 初始状态`。

#### Scenario: 显示隐藏混合冲突
- **WHEN** 同一目标收到同源显示/隐藏组和其他来源规则
- **THEN** 同值组按 and/or 激活，混合结果按固定全局优先级决定且不可配置

### Requirement: P0S2-R025 规则与题内状态解耦
RuleEngine MUST 只处理不可变规则事实和结果；PaperRuntime SHALL 负责实例级队列、级联、收敛和提交，队列不得传递 Question 对象或使用进程级 emitter。

#### Scenario: 两份试卷同时触发规则
- **WHEN** 两个 Paper 的题目在同一进程中同时变化
- **THEN** 每个实例只处理自身事实，Question 只拥有题内状态且不直接读写其他题目

