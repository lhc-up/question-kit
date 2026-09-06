# single-choice-answer-runtime Specification

## Purpose
定义单选题及其“其他”填空作答点的答案生命周期、合法投影、完整性、校验，以及 Paper 层同步聚合和恢复行为。
## Requirements
### Requirement: P0S2-R006 单选答案生命周期
SingleChoiceQuestion SHALL 使用 `default` 保存恰好一个有效 OptionId，并使用稳定 BlankId 保存所选“其他”选项内部作答点；所有读写结果 MUST 引用隔离。

#### Scenario: 选择其他选项并填写
- **WHEN** 调用方设置一个有效其他选项和其内部 blankId 答案
- **THEN** getAnswer 返回相同语义的新对象，清空或切换选项按契约移除不再适用的作答点

### Requirement: P0S2-R007 状态与合法投影独立
`isAnswered()`、`isComplete()`、`validate()` 和 `getLegalAnswer()` MUST 分别计算；合法答案可以是不完整投影，且失败的跨作答点规则只排除参与该规则的作答点。

#### Scenario: 部分合法但未完成
- **WHEN** 其他选项已选中且部分内部作答点合法、部分缺失或非法
- **THEN** 题目已作答但可能未完成，validate 返回全部问题，legal answer 保留独立合法部分

### Requirement: P0S2-R008 Paper 答案聚合与全量替换
Paper SHALL 默认按当前可见范围聚合答案，并 MUST 将 `setAnswers()` 作为一次全量替换事务执行，批量完成后只重算一次规则和派生状态。

#### Scenario: 草稿全量回填
- **WHEN** setAnswers 包含多个已知题答案、未知题 ID 和局部非法答案
- **THEN** 未出现题目被清空，合法部分应用，未知或非法部分诊断，外部只观察到一个稳定终态

### Requirement: P0S2-R021 答案命令逐层诊断
Question 和 Paper 答案写命令 MUST 返回当前调用的只读 diagnostics；结构、ID、key 或局部值不匹配不得抛错或阻断其他答案恢复。

#### Scenario: 二次进入回显脏答案
- **WHEN** 历史答案同时包含可识别和不可识别部分
- **THEN** 可识别部分恢复，不可识别部分被忽略并定位，用户仍可继续作答

### Requirement: P0S2-R022 Paper 直接校验
Paper SHALL 提供同步无副作用的 `validate()`，只聚合当前有效参与范围；包 MUST NOT 提供独立 `validatePaperAnswers()` 或 `ValidatePaperAnswersResult`。

#### Scenario: 无现成运行时的离线校验
- **WHEN** Node 或服务端需要校验 PaperInput 与 AnswerMap
- **THEN** 调用方可创建临时 Paper、setAnswers、validate、dispose，并得到与真实作答一致的结果

