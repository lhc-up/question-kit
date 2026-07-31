# 业务与系统事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

## 零、四个仓库

| 仓库 | 角色 | 技术栈 | 本地 git |
|---|---|---|---|
| `sources/questionnaire-admin-web-v3.0` | 出题源头 / 考试管理 | Vue2.6 + element-ui 2.15 + iview 3.1.4 + webpack4 | ✅ 有 |
| `sources/eachina-question-web` | 题库 / 组卷 / 审核 | Vue2.6 + view-design 4.7 + webpack4 | ✅ 有 |
| `sources/questionnaire-answer-v3.0` | 答题端 + Electron 22 | Vue2.6 + view-design 4.7 + webpack4 | ✅ 有 |
| `sources/wj-core` | 引擎尝试（TS） | 框架无关 TS + rollup + mitt | ✅ 有 |

---
