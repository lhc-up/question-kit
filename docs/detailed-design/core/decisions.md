# Core 模块决策与问题

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：detailed-design/core
>
> 来源：`docs/archive/legacy-documents/02-重构决策.md`

## 原文条目

| **D-031** | **计分：本期不实现，但 core 要预留**。业务目前不要求积分；以后其他业务可能会有 | ✅ 已定 | F-030 | **数据模型需留扩展位**（否则以后加即 breaking change）；量表题需留数值维度；§9 生态展望相应修正——原写"本期不做"，实为"**前端根本没有**" |
| **Q-LEG-01** | **单元测试边界**：core 拆分内部模块（D-041）后，模块之间的单测边界如何定？是否每个模块建独立子测试套件？ | 开放 | 03 架构设计 |
| **Q-LEG-04** | **core 与 Vuex 的边界**：现状 Vuex 存 `userInfo/sysDate/zoom/isMobile/isAnonymous/isMockAnswer/pageLoading/networkInterfaces` —— **用户态 / 设备态**与**答卷态**须严格区分。是否在设计文档中显式画这条边界？ | 开放 | 03。关联 F-037c（`InteractiveUtil` 直接 `mapState(['userInfo'])` 拿 projectId）、F-011 P3-4（4 套状态机制并存） |
  > **修正**：原写"本期不做"——实为**前端根本没有计分逻辑**（F-030）。本期按 D-031 只**预留扩展位**。
