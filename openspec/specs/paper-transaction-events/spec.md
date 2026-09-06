# paper-transaction-events Specification

## Purpose
定义所有公开写命令统一进入 PaperRuntime 事务，并通过少量按类型的实例事件通知已提交稳定结果，而不暴露内部规则过程。
## Requirements
### Requirement: P0S2-R031 四类结果事件
Paper SHALL 支持分别订阅 `answerChange`、`questionStateChange`、`progressChange`、`structureChange`，并支持 `'*'` 接收这四类事件。

#### Scenario: 按类型与通配订阅
- **WHEN** 同一事务改变答案、题目状态和进度
- **THEN** 对应类型监听者只收到自身事件，通配监听者收到相同的三类事件

### Requirement: P0S2-R032 事务后合并通知
一次公开写命令 MUST 在规则和派生计算完整提交后通知；每类实际变化最多通知一次，多类顺序固定为 structure、answer、questionState、progress。

#### Scenario: 作答触发多类变化
- **WHEN** 一个答案命令引发规则显隐、答案清理和进度变化
- **THEN** 监听者按固定顺序收到合并事件，回调读取到完整稳定终态

### Requirement: P0S2-R033 无变化不通知
无实际状态变化、只读调用、validate、diagnostics、Clock 自然流逝和规则内部步骤 MUST NOT 产生公共结果事件。

#### Scenario: 完全无效的答案命令
- **WHEN** 答案命令的所有内容均不可应用且运行时状态未变化
- **THEN** 命令返回 diagnostics 但任何订阅者都不被通知

### Requirement: P0S2-R034 实例订阅生命周期
订阅 MUST 绑定单个 Paper；取消函数和 dispose MUST 可释放监听者，包不得提供 Question/Page 订阅或进程级事件总线。

#### Scenario: 回调中取消订阅
- **WHEN** 监听者在通知回调中取消自身并新增另一个监听者
- **THEN** 当前通知使用开始时快照，后续通知反映新集合，dispose 后不再通知

### Requirement: P0S2-R035 Question 命令统一事务
从 Paper 获取的 Question 公共答案命令 MUST 委托所属 PaperRuntime；Paper 批量设置 SHALL 复用内部局部应用原语，不得绕过或递归创建逐题事务。

#### Scenario: 直接调用 question.setAnswer
- **WHEN** 调用方直接设置附着 Question 的答案
- **THEN** 规则、派生状态和订阅在一个 PaperRuntime 事务中生效

