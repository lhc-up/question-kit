# ADR-001 包与仓库拓扑

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：architecture/package-topology
>
> 来源：`docs/archive/legacy-documents/02-重构决策.md`

## 原文条目

- **业务端的构建兼容目标不归组件库管**（见 D-002）。
| **发版节奏** | 同一团队，但**业务系统发版解耦**（各项目自选升级时机） | 只要求组件库有**语义化版本号**。**注意**：这与"组件库自身是否 core+ui 同仓"无关，见 D-004 |
> 2. **一致性结构性保证**（D-011/012/022）：DOM/模板 100% 在 `ui`、逻辑 100% 在 `core`；`ui` 保留 SFC 模板供宿主编译，SFC script 为普通 JavaScript，内部 TypeScript 逻辑在包内预编译；`core` 零 DOM 可在 Node 跑。
| **D-001** | **Vue 兼容 = 甲**：现在就要能跑在 2.6 / 2.7 / 3 上。`wj-ui` 使用三版共同支持的 Options API/模板子集，不使用 `vue-demi` 或 `@vue/composition-api` | ✅ 已定（2026-07-30 修订） | F-046 | 三版 fixture 各有独立 manifest、lockfile 和安装目录，只消费 tarball；Vue peer 只声明实际验证范围。公共组件值不绑定 Vue2/3 专属类型，props/events/ref 使用框架无关接口。各阶段只增加当期已有能力 |
| **D-002** | **组件库与宿主分别负责兼容目标**：库不接管也不继承宿主 browserslist、core-js 或 webpack 大版本；两包自行以 ESM + ES2015 为发布基线，不承诺 IE、不注入全局 polyfill，并在 Vue 2.6/2.7/3 隔离消费者中证明发布物可解析、构建、挂载和交互 | ✅ 已定（2026-07-30 修订） | F-046 | 浏览器产品矩阵与旧环境转译/polyfill 属于宿主；包格式、ES2015 语法和消费兼容属于组件库门禁 |
| **D-003** | **接入可改宿主配置 / loader / 规则**，前提是牵扯面不大。可动 vue-loader 和源码放行规则，**不动 webpack 大版本**；发布 SFC 的 script 已是普通 JavaScript，不要求宿主新增 TypeScript loader | ✅ 已定（2026-07-29 修订） | F-046 | 5 份 webpack 配置的必要改动降级为「接入配置清单」，并由真实消费者 fixture 提前验证 |
| **D-004** | **两包独立 SemVer 与发布**：`wj-core`、`wj-ui` 不锁步升版，分别维护 Changesets、Release PR、CI、tag 和 release；发布级变更用 Changesets 记录，合并各仓 Release PR 才触发本仓正式发布 | ✅ 已定（2026-07-30 修订） | — | UI 自身交互/样式变化可独立发布；只有 UI 依赖未发布的新 Core 契约时才先发 Core。不存在跨仓原子发布或统一 tag；只影响一个包时不产生另一个包的空版本。开发 Node/npm 初始一致但可独立升级，不构成公共包契约 |
| **D-010** | **两个包**：`core`（纯 TS / 框架无关 / 零 DOM / 预编译）+ `ui`（SFC 模板 + 普通 JavaScript script / 内部 TypeScript 预编译 / 声明与样式预编译）。`adapters` 是 core 包内固定执行的入站能力，只做单份 `PaperInput → PaperSchema` | ✅ 已定（2026-07-30 修订） | — | 否决早期 6 包细分；宿主选择 paperJson 或 paperCodeJson 后传入，库不识别业务字段名；宿主不注册自定义 Adapter；答案出站不属于当前 adapter 职责 |
| **D-011** | **Vue 兼容 = 模板由宿主编译、TypeScript 逻辑由包预编译**：发布物保留单套 `.vue` 模板，SFC 只含 `<template>` 与普通 `<script>`，不含 style block 或 CSS 导入；internal bindings/controllers 预编译为 ESM + ES2015，公共入口发布框架无关 `.d.ts`；`src/styles/` 统一预编译为唯一 `style.css`；唯一入口清单生成现代 exports 与 webpack4 实体子路径；不发布 CJS 或第二套 render-function 包 | ✅ 已定（2026-07-30 修订） | F-046 | Vue/Core 为必需 peer 并 external；运行时依赖默认 external，显式 allowlist 才可内联。宿主显式引入一次 CSS；不依赖桥接库。根与子路径的 JS/types/实体必须一致 |
**D-001～D-004 / D-010～D-011 冻结修订（2026-07-29）**：用户明确授权把跨阶段讨论中的工程结论同步为冻结契约。原因是现有宿主不能消费 TypeScript SFC，且桥接库不再作为新项目基础依赖。影响范围为 wj-ui 发布物、Vue 兼容验证、两包版本发布和 CI 私仓门禁。迁移方式：SFC 保留模板但改用普通 JavaScript script，内部 TypeScript 预编译；删除 vue-demi/composition-api 依赖；以 Vue 2.6/2.7/3 隔离消费者验证；两包独立 SemVer 并通过 Changesets、Release PR 和受保护 CI 发布。
- ~~不为 Vue 3 做兼容性设计，仅靠 vue-demi 自然兼容~~ → **推翻**：见 D-001。
| **D-094** | ✅ **已定（2026-07-30 修订）**：实现包落在根目录 `wj-core/` / `wj-ui/`；`sources/wj-core/` 仅作只读迁移参考。`wj-core` / `wj-ui` 是仓库名、逻辑名和 registry 接入前的私有临时 npm 基础名；scope 属于 npm 包名，最终 npm 标识须在首次正式发布前按公司 registry 规则确认 | D-004 已解除“发版解耦”的约束；F-042：**当前不存在任何私有 registry，从零开始**。首次发布前改名并重跑完整门禁；首次发布后改名按新包迁移处理 |
| 5 兼容 | 39 | D-002/003 关 9 条 | **移除 10 条** | ~15 |
| ~~npm 私服~~ | ~~跨多项目的 npm 私服引入~~ | ✅ **已转** | → D-094。事实：F-042（**当前不存在任何私有 registry**） |
| ~~**Q-LEG-12**~~ | ✅ **已关闭（2026-07-30 修订）**：registry 未知时源码和 dist 均 `private: true` 且不写占位 `publishConfig`；接入时确认最终包名和精确 registry。最小权限 token 仅存 CI Secret；各仓独立发布、tag 和失败续发，跨包时 Core 成功/UI 失败只重跑 UI | 03 / 工程；F-042、D-094 |
| ~~**Q-LEG-14**~~ | ✅ **已关闭（2026-07-30 修订）**：两包分别维护独立 SemVer、Changesets、Release PR、CI、tag 和 release；UI 只有依赖未发布的新 Core 契约时才后发，不建立跨仓统一发布事务。冻结契约修改仍须明确授权 | 03 / 工程 |
- **build 配置改动**：放行 `ui` 的 `.vue` 模板和普通 JavaScript script（三端**不是 vue-cli**，需手改 webpack 配置；answer 有 **5 份**）；引 `style.css`；不新增 TypeScript loader、`@vue/composition-api` 或 `vue-demi`；**eachina 补 `useBuiltIns`**（D-002 备案）
- **2026-07-29**：经用户明确授权修订 D-001～D-004、D-010～D-011，并关闭 Q-LEG-12/Q-LEG-14。`wj-ui` 改为“模板源码保留、TypeScript 逻辑预编译”的单套产物，不依赖 vue-demi/composition-api；三版本兼容由真实消费者矩阵验证；两包采用独立 SemVer、Changesets + Release PR 和受保护 CI 私仓发布。原因、影响范围和迁移方式见 §4.2 冻结修订说明。
- **2026-07-28**：跨阶段工程讨论发现 tsup 官方已停止积极维护。经逐项确认，D-011 的 core 构建工具修订为 Rollup + tsc；影响仅限开发期构建与验证配置，不改变 core 预编译边界、包名、公开 API 或依赖方向。目标工程尚未创建，无存量实现迁移。
  - **新增 20 条决策**（D-001~005 / D-020 / D-021~023 / D-030~036 等），详见 §4。
