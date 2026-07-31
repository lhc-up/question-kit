# 工程运行与兼容性事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

## D. 工程现状

### F-040 三端零测试、零 CI、零监控、无 sourcemap

| 维度 | 事实 |
|---|---|
| 测试 | `find … -name '*.test.js' -o '*.spec.js' -o 'jest.config*' -o '__tests__'` → **空**；三个 `package.json` 的 `scripts` **无 `test`**；`grep -iE '"(test\|jest\|mocha\|vitest\|cypress\|karma\|@vue/test-utils)"'` → **无匹配** |
| CI | 三端**无任何 CI 配置文件**（无 `.gitlab-ci.yml` / Jenkinsfile / `.github/`）；只有 `Dockerfile` 与 `.iflycode/mcp/`（AI 工具配置） |
| 监控 | `grep -riE 'sentry\|bugsnag\|fundebug\|raven\|window.onerror\|errorHandler'` → 只命中 `answer/src/libs/js/error.js`（`Vue.config.errorHandler` + `window.onerror`，**只调本地 Logger，不上报服务端**）。**admin 与 eachina 零命中** |
| sourcemap | 三端主构建**无 `devtool` 配置**（webpack4 production 默认 `false`）；唯一显式配置 `answer/builderClient/webpack.viewRender.config.js` → `devtool: devMode ? 'eval-source-map' : false`。admin 另有 `optimization.minimize: false` |

### F-041 Dockerfile 只 COPY dist，构建在本地手工完成

`admin/Dockerfile` 与 `answer/Dockerfile` 全文均为 5 行：`FROM nginx:1.24.0` / `COPY ./dist/. /usr/share/nginx/html/` / `COPY nginx.conf` / `COPY default.conf`。**无 build stage、无 `npm ci`、无 node 镜像。**

### F-042 不存在私有 npm registry

- admin 与 eachina **无 `.npmrc`**
- `answer/.npmrc` 存在，但**通篇是 `#` 注释的龙芯打包手工步骤，没有一行 registry 配置**
- lock 文件 registry 分布：admin 1330 条全部 `registry.npmmirror.com`；eachina 1267 条同；answer 1746 条 npmmirror + **47 条 `registry.npmjs.org`（混源）**
- **无任何私有包依赖痕迹**

### F-043 分支现状

> **更新（2026-07-17）**：admin / answer 的 `.git` 已由用户补齐，本节已可查证。详见 **F-043b / F-043c / F-043d**。

| 仓库 | git | 分支 | 最后提交 | 分支间差异 |
|---|---|---|---|---|
| admin | ✅ | 本地 10 / **远程 46**；两个 remote（`iflytek`=立云 / `origin`=eachina） | `liyun/develop` 2026-07-17 | 见 F-043c |
| answer | ✅ | 本地 12；**三个 remote**（`iBuild` / `iflytek` / `origin`）；分支体系与 admin 同构（`support/*` + `build/*` + `liyun/*`） | `liyun/develop` 2026-04-08 | 见 F-043c |
| eachina | ✅ | `master`、`develop`、`develop-bsd` | develop 2026-04-15；**master 2024-02-26「Initial commit」** | **master↔develop：387 files, +87,857 行**（纯 insertion）；develop↔develop-bsd：3 files / 9 行 |
| eachinaQuestionCore | ✅（独立仓库） | `master`、`develop` | pin 在 `67e18bd` | — |

**注**：admin 与 answer 的工作区均不干净（`git status --short` 各有若干 ` M` 文件，多为 `context.js` / `public.js` 等接口配置），说明当前 checkout 与任何 commit 都不完全对应。

- eachina 的 `master` 是空壳但 `origin/HEAD → origin/master` 指向它 ⇒ **无法用 git 回答"线上跑的是哪个 commit"**
- `develop-bsd` 是长期存活的**部署变体分支**，改动仅在构建配置（`runTimeConfig.js` 的 `router:["/tk/api"]→["/api"]`、webpack 去掉 `${contextName}/` 前缀、`context.js`），靠手动 merge 维护
- eachina 工作区不干净：`git status --short` → ` M package-lock.json`

### F-043b 两条产品线 + 客户定制分支体系（2026-07-17 拿到 git 后新增）

> 本节是**摸底初版整个遗漏的维度**。初版记录的"admin 有若干分支手动同步"被证实，但**严重低估**。

**两个 remote = 两条产品线**（admin 与 answer 同构）：

| remote | 地址 | 产品线 |
|---|---|---|
| `iflytek` | `ssh://code.iflytek.com:30004/EPD_EBG_GJJC/**LIYUN_QYJC_PRO**/WEB/SUB_MODULE/questionnaire-admin-web.git` | 立云 |
| `origin` | `git@39.96.31.218:**eachina**/questionnaire-admin-web-v3.0.git` | eachina / 国测 |

**分支规模**：admin 本地 10 / **远程 46**；answer 有三个 remote（`iBuild` / `iflytek` / `origin`）。

**admin 分支拓扑**（以 `develop` 为基线）：

```
develop  ← 题目功能真正的主线（分叉后 291 个题目相关提交）
  ├── master / test                     题目代码【零差异】，三者同步
  ├── liyun/develop                     2022-11-17 分出 · 独有 18 个题目提交
  ├── liyun/develop-ui
  ├── support/bnu-area-2025      ┐
  ├── support/jiangsu-2024       ┤ 2024-12-05 分出 · 独有 68 个题目提交
  │      └ 这两条题目代码【完全相同】，可当一条线看
  ├── support/bnu-area-2025-guangxi  ┘ 独有 73 个题目提交
  └── feature-batch-import-question    5 文件 · 509+/3- 纯新增
```

**活跃度**（`git log -1` 实测）：`liyun/develop` 2026-07-17（haoluo2）/ `develop`·`master`·`test` 2026-07-03（haoluo2）/ `support/bnu-area-2025`·`support/jiangsu-2024` 2026-05-25（hlwang7）/ `support/…-guangxi` 2026-01-09（hlwang7）/ `pressure` 2026-03-30。

### F-043c 分支间题目模块差异（已排除 `formula/` vendored 噪声）

| 分支 | vs `develop` | 性质 |
|---|---|---|
| `master` / `test` | **零差异** | 与 develop 同步 |
| `liyun/develop` | 31 文件 · **667+ / 63-** | 有 develop 没有的代码 |
| `support/bnu-area-2025` | 41 文件 · **911+ / 634-** | **双向分叉**（develop 独有 72 提交 vs 它独有 68） |
| `support/jiangsu-2024` | 41 文件 · 911+ / 634- | **与 bnu-area-2025 完全相同** |
| `support/…-guangxi` | 101 文件 · **1251+ / 3524-** | 主要是**落后**（缺 develop 的代码），非定制 |
| `feature-batch-import-question` | 5 文件 · 509+ / 3- | 纯新增功能 |

**admin 三条线去重后需归并的题目文件：108 个。**

**answer 的分支拓扑与 admin 同构**（以 `develop` 为基线，已排除 `formula/`）：

| 分支 | vs `develop` | 性质 |
|---|---|---|
| `master` / `test` | **零差异** | 与 develop 同步 |
| `liyun/develop` | 9 文件 · 272+ / 177- | 双向分叉 |
| `build/liyun-develop` | 9 文件 · 272+ / 177- | **与 `liyun/develop` 完全相同** ⇒ `build/*` 是构建镜像分支 |
| `support/bnu-area-2025` | 7 文件 · 260+ / 175- | 双向分叉 |
| `support/jiangsu-2024` | 7 文件 · 260+ / 175- | **与 bnu-area-2025 完全相同**（同 admin） |
| `support/…-guangxi` | 48 文件 · 711+ / 1856- | 主要是**落后**（同 admin） |
| `build/develop` | 12 文件 · 45+ / 142- | 构建分支 |

**answer 的分叉点：2026-04-27（仅 3 个月前）。develop 独有 7 个题目提交，`support/bnu-area-2025` 独有 80 个** —— **与 admin 相反**（admin 是 develop 291 / liyun 18）：answer 侧 `support` 分支在题目模块上更活跃。但两者差异仅 7 个文件，规模可控。

**answer 三条线去重后需归并的题目文件：48 个。**

> **分支维度的 B1 总规模：admin 108 + answer 48 = 156 个题目文件**（eachina 仅 `master`/`develop`/`develop-bsd`，且 `develop-bsd` 只差构建配置，题目代码无差异）。

> **噪声警告**：不排除 `formula/` 时，guangxi 的差异会显示为 111 文件 / 6404+ / 9391-——其中 `mathquill.js` 单文件就占 5085+/5091-，是 **vendored 第三方库的漂移**，不是业务差异。任何分支 diff 都必须先排除 `*/formula/*`。

### F-043d 定制分支改动了题目核心（不只是业务壳）

`support/bnu-area-2025` vs `develop` 的改动文件横跨**全部四个面**：`makeQuestion/`(11 个题型) / `answerQuestion/`(7 个) / `answerPreview/`(3 个，编码手册) / `codingManual.vue` / `questionConst.js` / `questionUtil.js`。

`support` 分支近期题目相关提交样本（说明它在做真实的业务功能演进）：
```
2026-04-29 feat：工具字体规整，提取为变量，并增加兜底字体。
2026-04-27 feat：题号字体、字号使用统一设置。
2026-04-27 feat：合并国测最新代码。          ← 上游还有"国测"
2025-12-05 feat：作答时增加isMockAnswer字段，管理端预览时始终为true。
2025-12-05 feat：上传图片时，缩略图尺寸支持小、中、大三种尺寸。
2025-12-04 fix：修复带填空的排序题录入编码问题。
2025-12-04 feat：问卷中的段落说明，增加配置项。
```

**双向分叉实证**：`makeQuestion/singleQuestion.vue` 中，"提示"字段在 `support` 分支**支持富文本**（`v-if="!data.tips.isHtml"` + `v-html="data.tips.html"`），在 `develop` 只有纯文本 `<Input maxlength="200">`。blame：该能力由 **luohao 于 2019-07-05「初始化」**引入 ⇒ **不是 support 新增，是主线后来砍掉了**。

### F-043f 分支差异按模块收敛（B1 摸底部分，2026-07-17）

> **判据**（D-006）：**业务级差异** → 业务方决定，库不管；**题型内部能力差异** → 属库能力范围，取并集。
> **粒度**：本节只到模块级。逐文件清单属详细设计/执行阶段。

**admin（基线 `develop`，已排除 `*/formula/*`）差异文件的模块分布**：

| 模块 | vs `liyun/develop`(31) | vs `support/bnu-2025`(41) | vs `guangxi`(101) |
|---|---|---|---|
| 出题 `makeQuestion` | 6 | **15** | 16 |
| 预览 `previewQuestion` | 5 | 4 | 10 |
| 编码手册 `answerPreview` | 1 | 2 | **18（全量）** |
| 答题-考试 `examination` | 2 | 4 | **18（全量）** |
| 答题-问卷 `answerQuestion` | 2 | 6 | 16 |
| 富文本 `richHtml` | 4 | 1 | 5 |
| 公共库 `questionConst/Util` | 1 | 0 | 2 |
| 出题模块 `modules` | 7 | 6 | 12 |
| 业务壳（`answer.vue`/`make.vue`/`codingManual.vue`） | 3 | 3 | 4 |

#### F-043f-1 🔴 核心结论：分支差异的绝大部分**不是客户定制，是互未回流的题型能力演进**

实证（提交消息 + 抽样 diff）：

| 分支 | 差异的真实性质 | 分类（D-006） |
|---|---|---|
| **`support/bnu-2025`**<br>（= `jiangsu-2024`，题目代码完全相同） | `feat：排序题增加其他选项`<br>`feat：匹配题题型增加选项重复选择`（即样本中的 `optionRepeat`）<br>`feat：填空题设置跨空校验时，规则下拉框增加清除按钮`<br>`feat：选项序号由 A、改为 A.`<br>`feat：问卷中的段落说明，增加配置项`<br>`feat：富文本编辑器删除高度限制`<br>`fix：修复出题时试题组中单选/多选无法切换`<br>`feat：合并国测最新代码` | **题型内部能力** ⇒ **取并集进库** |
| **`liyun/develop`** | `feat：各题型提示限制200字，量表题增加提示字段`（→ 量表题全套 5 面都改）<br>`fix：修复量表题提示信息展示问题`<br>批量导入（`batchImportParser.js` + 那个 `+` 正则修复）<br>上传组件 ×4（`richHtml/components/upload{Audio,Image,Video,Resource}`） | **题型内部能力** ⇒ **取并集进库** |
| `liyun/develop` | 删除交互题出题入口（`questionType.vue`） | **业务级** ⇒ 库不管（用户已裁决） |
| **`guangxi`** | `answerPreview 18/18`、`examination 18/18` **全量覆盖**，且 1251+/**3524-**（删除远多于新增） | **整体落后的旧版快照，非定制** ⇒ 归并方向是**它同步主线**，无需分拣 |

⇒ **`support/*` 名为"支持某客户"，实际在做通用题型能力增强，且未回流 `develop`。**

⇒ **B1 的性质由此改变**：不是「分拣哪些客户定制该排除」，而是**「把散落各分支、互未回流的题型能力收敛回来」**——这正是组件库要解决的问题本身。

#### F-043f-2 `tips`（提示）能力的三方分歧（典型样本）

| 分支 | `tips` 状态 |
|---|---|
| `support/*` | **支持富文本**（`v-if="data.tips.isHtml"` + `v-html`）——2019-07-05「初始化」时就有 |
| `develop` | 纯文本 `<Input maxlength="200">`，**部分题型有** |
| `liyun/develop` | 纯文本，且**给量表题补上了**（2026-06-04） |

⇒ 按 D-006：题型内部能力 ⇒ **库取并集 = 富文本 tips + 全题型覆盖**。

#### F-043f-3 噪声提醒

抽样 `support` 的 `makeQuestion/tableQuestion.vue`，差异**只是 `<rich-html>` 标签的格式换行**——纯噪声（印证 F-004① 的"格式噪声 0–69% 不等"）。**逐文件分拣前必须先 `diff -w -B` 去噪。**

### F-043e ⚠️ `liyun/develop` 不可作为参照系

本次摸底**两次**因为拿 `liyun/develop`（仓库的默认 checkout）当"admin 的现状"而误判：

| 误判 | 真相 |
|---|---|
| "admin 出题端注释掉了交互题入口" | 只有 `liyun/develop` 注释了；`develop`/`master`/`support/*` **都启用** |
| "admin 所有分支都缺题型 19" | 只 grep 了 `QUESTION_MAP` 格式，漏了 `QUESTION_TYPE.interactive: 19`（所有分支都有） |

⇒ 任何"系统有没有 X 能力"的判断，**必须在 `develop`（基线，D-007）上做**，不能用当前 checkout。

> **修正（2026-07-17，F-043f 之后）**：初版把本节定性为「`liyun` 是**精简版**分支，砍掉了一批功能」——**不准确**。实测 `liyun` 在**业务级**砍了东西（交互题入口），却在**题型内部能力**上有**新增**（量表题 tips、批量导入修复、上传组件）。
> ⇒ 正确的定性是：**`liyun` 与 `develop` 是双向分叉的产品线，不是"主线 vs 精简版"的关系**。这也正是 D-006 那把尺子（业务级 vs 题型内部能力）的价值所在——同一条分支的差异要分两类看，不能整条打标签。

> 教训：本文档所有"admin 现状"类断言，若未注明分支，一律以 **`develop`** 为准。

### F-044 answer 存在长生命周期分支（间接证据）

`answer/CODE_REVIEW_86cd4cb.md`：提交 `86cd4cb`、分支 `Merge branch 'develop' into build/feature`、日期 2026/04/08、基础 `develop (9ea63a1) <- feature (5b1541f)`、统计 **feat 64 / fix 12 / merge 18 / 总计 94**。

**推论**：一个 feature 分支积累 94 个 commit 才合回 develop —— 长生命周期分支确实存在。

### F-045 eachina 的接入面：932 处 `@plugin/` 引用 / 184 文件

- `grep -rn '@plugin/eachinaQuestionCore' --include=*.vue --include=*.js eachina/src | wc -l` → **932**
- 涉及文件数 → **184**
- `grep -rn '@plugin/' | wc -l` 同为 **932** ⇒ **`@plugin` alias 100% 专用于 eachinaQuestionCore**，无其他 plugin，可整体重指向
- alias 定义：`eachina/pack/webpack.config.js` → `'@plugin': resolve('src/plugins')`

### F-046 宿主 build 配置现状

| 事实 | 锚 |
|---|---|
| 三端**都不是 vue-cli**，是手写 webpack4 ⇒ **`transpileDependencies` 在此代码库中无对应物** | — |
| babel-loader 全部 `exclude: /node_modules/`：admin 用 `{and:[/node_modules/], not:[/complex\.js/,/js-base64/,/mathjs/,/semver/,/ua-parser-js/,/xlsx/,/hotkeys-js/]}`（**7 个包的手工白名单**）；eachina **纯 exclude 无白名单机制**；answer 4 份 render 配置各自 exclude | `admin/pack/webpack.config.js`；`eachina/pack/webpack.config.js`；`answer/builderClient/webpack.*.config.js` |
| answer 共 **5 份 webpack 配置**（web 1 + Electron render 4） | `answer/builder/` + `answer/builderClient/` |
| admin/answer `postbuild: "es-check es5 dist/**/*.js"` | `package.json` |
| eachina `.babelrc` **无 targets、无 useBuiltIns、无 corejs**；core-js `^2.6.12` + `@babel/polyfill`（已废弃）。admin/answer 为 `useBuiltIns:'usage', corejs:3` + core-js `^3.41.0` | — |
| 三端 babel 插件集不同：eachina 有 `optional-chaining` 无 `nullish-coalescing`/`logical-assignment`/`transform-runtime`；admin/answer 反之 | `.babelrc` / `babel.config.js` |
| 三端 `vue: ^2.6.11` + `vue-template-compiler: ^2.6.11` + `vue-loader: ^15.9.x`（eachina 实装 15.11.1）。**三端实装版本均为 Vue 2.6**（2026-07-22 用户确认） | `package.json` |
| 三端 webpack `resolve` 块均**无 `symlinks` 配置**（webpack4 默认 `true`，会解析到真实路径） | — |
| less 全部 `javascriptEnabled: true` | 五处 webpack 配置 |
| admin 的 `webpack.config.js` **在配置层 `require` 业务源码** `../src/libs/interface/context.js` 取 `context.name` 拼 `output.filename` | `admin/pack/webpack.config.js` |
| answer 有 `overrides: { "webpack@4.47.0": { "terser-webpack-plugin": "^4.2.3" } }`；且 `extract-text-webpack-plugin@4.0.0-beta.0`（废弃且停在 beta）与 `mini-css-extract-plugin` **两个互斥的 CSS 抽取插件并存** | `answer/package.json` |

### F-047 样式现状

| 事实 | 锚 |
|---|---|
| admin 全局覆盖类名数实测：**`.el-*` 592 个** / `.ivu-*` 115 个；answer `.ivu-*` 37 / `.el-*` 0；eachina `.ivu-*` 109 / `.el-*` 0 | — |
| admin `main.js` 全局引入：`iview` + `element-ui` + `iview.css` + `my-theme.less` + `theme-elementui/index.css` + `elementui.less` + `element-override.less` + `public.less`（**均无 scoped**） | `admin/src/main.js` |
| **admin 已在生产使用 CSS 变量**：`--system-font-family` / `--tool-font-family` / `--tool-font-size` / `--tool-index-font-size` | `admin/src/libs/css/public.less`、`question.less`、`addQuestion.less`、`font.editor.css` |
| 三端 theme.less **变量名与色值已分裂**：admin `@themeColor:#5C798D`（注释「系统主题变量（UI 重构 PR1 后）」，含一整段「兼容旧变量名」别名）；answer `@themeColor:#1890FF`、`@successThemeColor:#46E2A6`（admin 是 `@successColor:#27AB7B`）。**eachina 自己就有两份 theme.less**（`src/libs/css/` 与 submodule 内） | — |
| 派生色用 less 函数在**编译期**计算：`@themeHoverColor: shade(@themeColor, 12%)`（answer 是 15%） | `theme.less` |
| `v-scoped` 自研全局指令：`inserted` 钩子里 `getParentScoped(el, 2)` **向上找 2 层收集所有 `data-v-` 属性**，再 `eachChild` **递归给所有子节点 setAttribute**。三端各有一份副本（**eachina 那份在 `src/libs/` 而非 submodule 内 ⇒ submodule 依赖宿主提供的指令**） | `libs/js/vueExtend/scoped.js` |
| 富文本编辑器**用 iframe 承载**：`.editor.css` 有专用 webpack 规则（`style-loader` 配 `attributes:{type:"text/css", for:'editor'}`），原注释：「.editor.css结尾的css文件是富文本编辑器中的iframe使用的css文件，先以style标签插入当前文档…初始化编辑器时，根据属性查询到style标签，把样式复制到iframe中」。`font.editor.css` 为此**把 CSS 变量重复定义了一遍** | `admin/pack/webpack.config.js`；`admin/src/libs/css/font.editor.css` |
| **rem 基准找不到设置代码**：eachina 大量 `0.14rem` / `0.16rem` / `0.32rem`（暗示 1rem=100px）；`answer/src/libs/css/fontsize.less` **全文只有一行被注释掉的 `html * { // font-size: .14rem; }`（空壳）但 `main.js` 仍在 import 它**；`document.documentElement.style.fontSize` / `htmlFontSize` 在三端 src 的 `.js` 中**零命中** | — |

### F-048 依赖现状（与题目功能相关）

| 依赖 | 事实 |
|---|---|
| UI 框架 | admin `iview ^3.1.4` + `element-ui ^2.15.14`（**双 UI 库并存**）；answer / eachina `view-design ^4.7.0`。**iview3 与 view-design4 类名前缀都是 `.ivu-`**。admin 声明了 `iview-loader` 但 webpack 中**未配置**（死配置） |
| `formula` | **3.7M**（richHtml 总 4.1M，90% 是它）。`Symbola.svg` 784K + `Symbola.ttf` 396K + `Symbola.eot` 396K ≈1.5M（eot 是 IE8 遗留）；`mathquill.js` 208K。**目录名拼写为 `mathquil`（少一个 l）**。`grep -riE 'mathquill\|katex\|mathjax\|mathlive' --include=package.json` → **零命中** ⇒ **vendored 源码，非 npm 依赖，无版本号、无升级路径**。依赖 jQuery（三端都有 `jquery ^3.4.1`）。**四处拷贝**（admin / answer / eachina-submodule ×2）。**未做 md5 比对** |
| `handsontable` | admin `@handsontable/vue ^3.1.0`（**只有 vue 包装器，无核心**）；eachina `@handsontable/vue ^3.1.0` + `handsontable ^14.2.0`。**实测两端 src 中 `handsontable\|hot-table\|HotTable` 零命中 ⇒ 死依赖**。（且 `@handsontable/vue@3.x` 是为 handsontable 8.x 设计的，配 14.2 本身就是错误组合） |
| `swiper` | eachina `^5.4.5` + `vue-awesome-swiper ^3.1.3`；admin `^6.0.4` + `vue-awesome-swiper ^4.1.1`；answer 无。**唯一使用点：`admin/src/views/examShow/indexScreen/indexScreen.vue`（大屏展示，非题目功能）** |
| `vxe-table` | **eachina 独有** `^3.13.21`；用在 `questionBankManage/examQuesBank/quesParams/structureParams.vue` 与 `structureParamsBank/components/structureParamsCom.vue`（**题目参数**相关，属题目功能范畴） |
| 其他跨端差异 | `@popperjs/core`：admin/eachina `^2.10.2`，answer **`2.4.0` 精确锁定**；`dayjs ^1.11.10` admin+answer 有、**eachina 无**；`core-js` eachina 2.6.12 vs admin/answer 3.41.0；`mathjs ^8.0.1` 三端一致；`axios ^0.19.2` 三端一致 |

### F-049 大卷子无虚拟滚动/分页/懒渲染

`grep -riE 'virtual-scroll|virtualScroll|vue-virtual|RecycleScroller|lazyload|IntersectionObserver'` 三端 → 仅命中**图片**懒加载，且只在 answer（`LazyImage.js`、`vImage.vue` 的 `ifIntersectionObserver`、`imageUtil.js` 含降级分支）。**admin 与 eachina 零命中——连图片懒加载都没有。题目列表层面三端全无。**

### F-050 开发者留下的已知坑

全项目 `TODO|FIXME|XXX|HACK` **227 处**；中文坑信号（`不要改|历史原因|兼容老|写死|临时`）**60 处**。题型目录内典型：

- `admin/…/answerQuestion/inventoryQuestion.vue` → `// TODO: 此处注释是否可以-待验证`（**作者自己不知道能不能删**）
- `inventoryQuestion.vue` → `// TODO: 规则暂未处理`
- `completionQuestion.vue` → `// TODO: 下面代码不应该放到 nextTick 中最后一行吗？`
- `answerPreview/multipleQuestion.vue` → `// hack:宽度不撑满，导致图片展示组件无法宽度100%，排版失效`
- `richHtml/richHtml.vue` → `TODO：图片相关，拆分为独立组件`
- `richHtml/components/editImageModal.vue` → `// hack：使裁剪框尺寸和图片一致`

### F-051 日志有 4 份副本

`admin/src/libs/js/logUtil.js`、`eachina/src/plugins/eachinaQuestionCore/libs/js/logUtil.js`（**在 submodule 内**）、`answer/src/libs/js/logUtil.js`、`answer/main/libs/js/logUtil.js`（**Electron 主进程**）。**实现未读**；日志去向、是否回传、保留策略未知。

### F-052 三端 API 上下文不同构

| 仓库 | 文件 | 结构 |
|---|---|---|
| admin | `src/libs/interface/context.js` | `{ name:'/wjgl', api:'/api/wj', host:'' }` |
| eachina | `src/libs/interface/context.js` | `{ name:'/tk', api:'/tk/api', host:'' }` |
| answer | `src/libs/interface/baseContext.js` | `{ name:'/wj', api:'/wj/api', **serverUrl** }` ← **字段名不同** |

answer 的 `context.js` 是**构建期生成物**：`build.js → writeContext()` 读 `baseContext.js`，`context.serverUrl = hostMap[versionType]`，**`context.api` 被前缀改写成绝对 URL**（其他两端是相对路径），然后写入 `src/libs/interface/context.js`（gitignore）。

---
