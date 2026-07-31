# 乱序决策与问题

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：detailed-design/capabilities/shuffle
>
> 来源：`docs/archive/legacy-documents/02-重构决策.md`

## 原文条目

| **D-036** | **规则与乱序互斥**：规则必须依赖题目顺序。**出题时要限制，答题时也要考虑** | ✅ 已定 | F-026h；F-027 | 现状乱序代码**完全没排除带规则的题** ⇒ **线上很可能已有此 bug**（规则目标题被换到源题之前）。core 的 shuffle 必须感知规则拓扑 |
| 4 | **乱序模型** | 与规则互斥已定（D-036）；「物理删段落说明」「样题豁免」「选项乱序仅限三题型」「老数据 `shuffle:true` 映射语义」待确认 | F-026 |
| **Q-LEG-02** | **shuffle 持久化策略**：乱序后存的是 idOrder + optionOrder；**新建题目（id 未变但 optionList 顺序重排）**怎么处理结构？ | 开放 | 03。关联 F-026e/f/g（boolean/object 双格式、paperStructure 复原顺序泄漏、不含匹配子题） |
