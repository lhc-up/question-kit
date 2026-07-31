# 交互题事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-037 交互题(19)

| # | 事实 | 锚 |
|---|---|---|
| a | 过程性数据走 **OSS 直传**，与答案主体分离，无事务 | `interactiveUtil.js → formatAnswer()`；接口 `/sys/file/interactiveProgress/ossUploadUrl` |
| b | **未上传即作废**：`if (!answer.answerData?.isUploaded) { answer.answerData = {}; }`，对组合题/试题组子题同样处理 | `interactiveUtil.js → removeUncompleteAnswer()` |
| c | 依赖 `projectId`（来自 `userInfo`），`InteractiveUtil = new Vue({store, computed:{...mapState(['userInfo'])}})` | `interactiveUtil.js` |
| d | 内容以 zip 包分发，**入口文件靠枚举猜测**：`const possibleEntries = ['index.html','main.html','app.html']` | `codeZipUtil.js` |
| e | OSS 可用性探测依赖**硬编码公网图片** `http://eachina-manager-service.oss-cn-beijing.aliyuncs.com/xxxping/ping.png`，"默认可用"+缓存上次结果 | `isOssValid.js` |

### F-078 交互题(19) 的完整字段值

```js
interactiveName: "1", interactiveContent: "2",
interactiveCover:   { id:"2078025106797309954", url:"", name:"韭菜.png", size:61262, width:194, height:185 },
interactivePackage: { id:"2078025296186912769", url:"", name:"art-eight-RiverMountain.zip",
                      size:1668329, describe:{ buildTime:"2026-…" } },
interactiveTimeLimit: null, interactiveTimeLimitType: "1"
```

- **`url` 均为空字符串，只有 `id`** ⇒ 资源 URL 需运行时解析（`ResourceUtil.storeResourceUrl`），印证 F-033
- `interactivePackage.describe.buildTime` ⇒ zip 包**是有 manifest 的**，与 F-037d「入口文件靠枚举 `['index.html','main.html','app.html']` 猜」形成对照：**describe 里可能已有可用信息，需复查 `codeZipUtil.js` 为何还要猜**

**交互题的架构（用户澄清，2026-07-17）**：

> admin 的交互题**其实是一层壳**，真正的交互题内容是个 **zip 包**：出题时传到服务器，作答时下载下来，**在 iframe 中打开作答**。

⇒ 对 core/ui 的含义：**交互题 = 容器**。库负责壳（题目属性 + zip 引用 + iframe 承载 + 答案记录/进度/提交），**不负责 zip 内部的交互内容**。这与早期思路一致（Q-LEG-03：「交互题本是录制过程 + OSS 存储，core 只关心答案记录 + 进度 + 提交，不关心渲染细节」）。

> **注意**：这是**第二处 iframe**。第一处是富文本编辑器（F-047），已由 D-021（换 headless 内核）消除；这一处是交互题内容承载，**无法消除**（zip 内是任意第三方内容，iframe 是必须的隔离手段）。⇒ 「CSS 变量/BEM 不跨 iframe 边界」的问题在交互题这里**依然存在**，但影响面小（iframe 内是独立的交互内容，本就不该继承库的样式）。
