# question-tree-schema-tools Specification

## Purpose
定义一份可独立使用、不可变且唯一理解 Paper Schema 子题结构的 Visitor，使所有题树转换共享同一遍历真相并保持结构共享。
## Requirements
### Requirement: P0S2-R026 唯一 Schema Visitor
包 MUST 提供支持 PaperInput/PaperSchema 的 `visitQuestions()`，按页面和同级顺序执行深度优先 enter/exit，并通过 Path 提供 remove、replaceWith、skipChildren 和 stop；`removeQuestionsByType()` MUST 是该 Visitor 的薄封装。

#### Scenario: 删除嵌套题型
- **WHEN** removeQuestionsByType 命中任意深度的容器或叶子题
- **THEN** 命中节点及其子树在同次遍历回溯中移除，空页保留，输入未修改且未变化分支复用引用

#### Scenario: Visitor 控制遍历
- **WHEN** visitor 在不同节点调用 replaceWith、skipChildren 或 stop
- **THEN** 访问顺序、路径和最终不可变结构符合统一契约，且不存在第二次题树遍历

