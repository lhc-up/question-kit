## 1. 规划保真与实施入口

- [x] 1.1 `[P0S1-TASK001]` 校验 proposal、4 份 spec、design 与 `P0S1-R001-R017`、`P0S1-T001-T105` 一一闭合，执行严格 OpenSpec validate，并把 Scenario/Task 映射补回追踪矩阵。（T103-T104）
- [x] 1.2 `[P0S1-TASK002]` 更新三份 Step 1 文档的冻结状态、当前进度和 change 路径，建立逐测试结果记录模板，确保 pending/blocked/pass/fail 及回归元数据不会混用。（T061-T063）

## 2. 三个独立仓库与统一脚手架

- [x] 2.1 `[P0S1-TASK003]` 在规划仓根目录初始化 `wj-core`、`editor`、`wj-ui` 三个独立 Git 仓，验证父仓 ignore、索引、submodule、gitlink 和 workspace 边界。（T001-T002）
- [x] 2.2 `[P0S1-TASK004]` 建立 `wj-core` 目录、真实 README/CHANGELOG、精确 Node/npm、独立 lockfile、统一脚本和基础工具配置，并完成干净 `npm ci`。（T003-T007）
- [x] 2.3 `[P0S1-TASK005]` 建立 `editor` 目录、真实 README/CHANGELOG、精确 Node/npm、独立 lockfile、统一脚本和基础工具配置，并完成干净 `npm ci`。（T003-T007）
- [x] 2.4 `[P0S1-TASK006]` 建立 `wj-ui` 目录、真实 README/CHANGELOG、精确 Node/npm、独立 lockfile、统一脚本和基础工具配置，并完成干净 `npm ci`。（T003-T007）
- [x] 2.5 `[P0S1-TASK007]` 为三仓提交 EditorConfig、gitattributes、ignore 和跨平台 Node 编排基线，验证路径、换行和独立工具升级边界。（T086-T090、T094）

## 3. 构建、公开入口与依赖契约

- [x] 3.1 `[P0S1-TASK008]` 实现 `wj-core` 最小框架无关 ESM/ES2015/声明/sourcemap 构建、公开入口和 build 失败门禁，不加入业务占位 API。（T008-T018、T069-T070、T095、T101）
- [x] 3.2 `[P0S1-TASK009]` 实现 `editor` 最小框架无关 ESM/ES2015/声明/sourcemap 构建、公开入口和 build 失败门禁，不加入 RichText 内核占位 API。（T008-T012、T014-T018、T069-T070、T095、T101）
- [x] 3.3 `[P0S1-TASK010]` 实现 `wj-ui` 根入口、shell、单套普通 SFC facade、框架无关声明和 `src/styles` 到唯一 `style.css` 的构建边界。（T008-T012、T014-T021、T027-T032、T069-T070、T095-T096、T101）
- [x] 3.4 `[P0S1-TASK011]` 配置三包 manifest、显式 exports、实体 facade、files 和 `sideEffects`，实现单一入口清单生成/校验及未公开路径阻断。（T016-T021、T097、T105）
- [x] 3.5 `[P0S1-TASK012]` 配置并验证三包 dependencies、peerDependencies、external 和内联 allowlist；UI 正式依赖 Core/Editor，Vue peer 使用冻结范围且无本地依赖。（T013、T022-T026、T037）
- [x] 3.6 `[P0S1-TASK013]` 为 UI SFC/style/facade 增加静态约束和 package smoke 断言，阻断主版本专属语法、style block、分散 CSS、预编译 render 与缺失引用。（T027-T032）

## 4. Staging、Tarball 与包质量

- [x] 4.1 `[P0S1-TASK014]` 在三仓实现 clean build、受控 staging、消费者 manifest 生成和 `npm pack --json`，确保生成物 ignored、清单确定且源配置唯一。（T012、T033-T034、T038、T097、T105）
- [x] 4.2 `[P0S1-TASK015]` 实现 Core/Editor 的隔离 tarball 安装、Node ESM/声明/内部路径 smoke，并验证隐藏相邻源码后仍自包含。（T010、T013-T015、T033-T038）
- [x] 4.3 `[P0S1-TASK016]` 实现 UI tarball 的入口、声明、SFC 路径、样式和依赖图 smoke，SFC 运行交由消费者 webpack 验证。（T019-T021、T032-T038）
- [x] 4.4 `[P0S1-TASK017]` 让 yalc 与 npm pack 复用同一构建、入口和文件白名单，并加入人为漂移失败检查。（T052、T098）
- [x] 4.5 `[P0S1-TASK018]` 集成 ESLint、Stylelint、Prettier、publint、TypeScript 5.0.4/开发版本声明解析、模块图和 sourcemap 检查。（T064-T070、T095-T096）
- [x] 4.6 `[P0S1-TASK019]` 从安装图和 bundle 图生成依赖/许可证清单，记录依赖审计元数据并按真实条件处理漏洞库和许可证规则。（T071-T074）
- [x] 4.7 `[P0S1-TASK020]` 从真实 tarball 生成 API 基线，验证三包 README、CHANGELOG、UNLICENSED/法律文件和未知元数据不被伪造。（T007、T075-T079）

## 5. 三版本真实消费者

- [x] 5.1 `[P0S1-TASK021]` 建立 Vue 2.6.14 + webpack 4 独立 fixture，安装本次三包 tarball并完成 Playwright 最小渲染。（T039、T042-T045）
- [x] 5.2 `[P0S1-TASK022]` 建立 Vue 2.7.16 + webpack 4 独立 fixture，安装本次三包 tarball并完成 Playwright 最小渲染。（T040、T042-T045）
- [x] 5.3 `[P0S1-TASK023]` 建立 Vue 3.5.41 + webpack 5 独立 fixture和 Vue 3 主组件测试，安装本次三包 tarball并完成 Playwright 最小渲染。（T041-T045、T065）
- [x] 5.4 `[P0S1-TASK024]` 实现三套 fixture 的临时 manifest/tarball lockfile/`npm ci` 编排，证明源 fixture 无写回、依赖图不共享且隔离副本结果一致。（T043-T045、T099）

## 6. 统一门禁、故障注入与持续回归

- [x] 6.1 `[P0S1-TASK025]` 完成三仓非交互 `verify` 顺序和失败传播，UI 门禁追加 package smoke 与三包联合 fixture，CI 只调用同源入口。（T005-T006、T046、T051）
- [x] 6.2 `[P0S1-TASK026]` 在临时副本注入 lint、类型、单测、构建、exports、pack 和消费者错误，验证最小门禁失败后可恢复且不污染正式工作树。（T047-T050、T091）
- [x] 6.3 `[P0S1-TASK027]` 注入依赖/peer、Changeset、发布保护、假 RED、skip 和源码穿透错误，验证门禁拒绝错误完成状态。（T052、T062、T081、T091、T102）
- [x] 6.4 `[P0S1-TASK028]` 实现有界超时、完整进程树终止、固定 seed、动态端口、独立临时目录和首次失败保留，并验证普通/空格/非 ASCII 路径。（T086-T089）
- [x] 6.5 `[P0S1-TASK029]` 将新失败模板接入各仓 verify 或联合 fixture，记录稳定编号、来源、命令、最小复现、失败/修复版本和执行状态。（T061-T063、T093）
- [x] 6.6 `[P0S1-TASK030]` 配置本地可验证的 CI 同源入口，并把 Linux、分支保护、在线扫描等未接入能力明确记录为 blocked 及解除条件。（T051、T057、T073、T092）

## 7. 版本、Changesets 与发布保护

- [x] 7.1 `[P0S1-TASK031]` 在三仓独立配置 Changesets、版本/changelog 和无变更行为，在临时副本验证缺失 Changeset 阻断与文档/测试豁免。（T055、T080-T082）
- [x] 7.2 `[P0S1-TASK032]` 实现 alpha/rc/latest 状态机、dist-tag、tag 计划和发布预检，阻断 beta 及不符合阶段的版本。（T053-T056）
- [x] 7.3 `[P0S1-TASK033]` 实现 private/onboarding、公共 npm、CI 身份、secret 和权限保护，确保网络副作用前失败且外部不可用项保持 blocked。（T056-T057、T078、T083-T084、T105）
- [ ] 7.4 `[P0S1-TASK034]` 实现 Core/Editor 先形成可安装版本、UI 后升级并联合验证的跨包流程，阻断源码复制和未交付契约。（T058-T060）
- [ ] 7.5 `[P0S1-TASK035]` 模拟跨仓局部发布失败与重跑语义，并为真实发布后精确重装、integrity/入口核对和 tag/release 后置建立条件式流程。（T085、T100）
- [ ] 7.6 `[P0S1-TASK036]` 实现 API 基线差异与 Changeset 级别校验，覆盖导出/子路径删除、类型收窄、CSS 入口和 peer 下界变化。（T075-T076、T081）

## 8. 最终验证与交付证据

- [ ] 8.1 `[P0S1-TASK037]` 在三个干净仓分别执行 `npm ci` 和 `npm run verify`，保存提交哈希、版本、命令与全部本地门禁结果。（T001-T038、T046-T098、T101-T102）
- [ ] 8.2 `[P0S1-TASK038]` 使用三个最新 tarball 重跑隔离 package smoke、三套消费者和全部负向样本恢复验证。（T033-T052、T086-T091、T097-T099）
- [ ] 8.3 `[P0S1-TASK039]` 汇总 `P0S1-T001-T105` 的 pass/blocked 证据，确认无无解释缺口，将三个目标仓提交哈希和外部解除条件补入追踪矩阵。（T057、T062、T073、T092、T100、T103-T105）
- [ ] 8.4 `[P0S1-TASK040]` 分别提交三个实现仓和规划仓状态更新；确认 Step 1 本地门禁达到冻结完成口径后，才恢复 Step 2 的冻结、OpenSpec 和 TDD 流程。（T103-T104）
