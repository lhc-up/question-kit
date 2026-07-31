# ADR-004 UI 发布与兼容

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：architecture/ui-distribution
>
> 来源：`docs/archive/legacy-documents/02-重构决策.md`

## 原文条目

| **技术栈** | 三端 Vue 2.6 全线一致；UI 库不同（F-048） | UI 库差异是抽取的主要摩擦点 → 由 D-012（自研全套）解决 |
| **D-012** | **不使用第三方 UI 框架**，自研全套组件 | ✅ 已定 | F-048 | 213 个文件的模板层深度绑定 3 套框架（Alert/Icon 即 iview/view-design 组件，F-004②）⇒ 自研意味着模板层全部重写 |
| **D-013** | **UI 库范围 = 全套四个面**（出题 / 预览 / 编码手册 / 答题），不可分割 | ✅ 已定 | F-008 | 四个面是不同职责，不可合并为一个 mode 组件；但必须全套进库 |
| **D-015** | **样式**：作者态用预处理器 → 发布前预编译成纯 `style.css`；隔离用**库前缀 BEM**（弃 scoped）；换肤用 **CSS 变量** | ✅ 已定 | F-047 | 见 D-021 |
| **D-016** | **CSS 变量是硬要求，兼容范围向它让步** | ✅ 已定 | F-047（admin 已在生产使用 CSS 变量） | — |
| **D-022** | **换肤 = 库内不用 `shade()`，派生色也走 CSS 变量** | ✅ 已定 | F-047（`@themeHoverColor: shade(@themeColor,12%)` 在编译期固化，与运行时换肤冲突） | 库需自带一套设计 token（`--x-color` / `-hover` / `-active`…）；宿主换肤要给**整套**而非一个主色；token 体系设计留 03 |
| **D-092** | ✅ **已定**（2026-07-30 修订）：token 体系 = CSS 变量 `--wj-*`，按**交互状态**组织，不做设计语言分层；派生色独立定义、不用 `shade()`；只发布 `style.css`，不承诺 IE 专用降级产物。详见 `03-架构设计-ui.md` §6 | 由 D-022 引出；与 D-002 的组件库兼容边界一致 |
| **D-093** | ✅ **已定**（2026-07-22）：自适应 = **px + CSS 变量**；响应式换 token 值，**不用 rem、不吃宿主 `html` 基准**、不内建断点（移动端由宿主/壳层覆盖 token）。详见 `03-架构设计-ui.md` §6.4 | F-047：eachina 用 `0.14rem`（暗示 1rem=100px）；answer 的 `fontsize.less` 被整个注释掉只剩空壳却还在 import ⇒ 这里出过事 |
| **D-096** | ✅ **已定**（2026-07-22）：① 上传 = event-driven `@upload`（`{file, scene, onProgress, resolve, reject}`，库只强制 **`wjResourceUrl`**（库前缀，避免与业务 `url` 冲突），其余业务扩展原样存）；② 资源 = 注入 `resolveResourceUrl(id)`（存 id、展示时解析，库不碰 OSS/CDN，补 F-078）。签名细节 → DD-UI-04。详见 `03-架构设计-ui.md` §8 | 配套结论："库不出 body 级 UI（无 Message/Modal）⇒ z-index / Portal 议题消失" |
