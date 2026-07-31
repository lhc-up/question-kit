# 单选题垂直验证计划

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/2026-07-27-refactor-implementation-process-design.md`

### Step 5：单选题垂直验证

目标：组合验证 Step 1～Step 4 产物，形成从真实包安装到单选题业务行为的完整库内闭环。

主要交付物：

- 从实际 Core/UI tarball 安装并只使用公共入口。
- Core、UI、富文本、SingleChoice Edit、Answer/Preview 和 Coding 组合验证。
- Vue 2.6/2.7/3、webpack4、SFC 编译、响应式更新和样式共存验证。
- 单选真实样本、新旧成功行为、异常路径和状态恢复对拍。
- 可复用的题型垂直测试模板和 Step 6 宿主试点接缝。

退出门禁：

- 单选题从输入归一到 Edit、Answer/Preview、Coding 的端到端场景全部通过。
- 三套消费者均从真实 tarball 使用约定公共入口完成场景验证。
- 单选样本对拍、包边界、兼容和异常回归通过。
- 出现的 Core/UI 可实现性问题已回写正式设计并重新验证。
