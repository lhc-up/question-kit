# 富文本模块事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-031 富文本内的数据通道（共 4 类）

全仓 `grep -rhoE "[a-zA-Z-]*(BoxElement|FrameBox|rich-html-[a-z-]+)[a-zA-Z]*"` 去重后：

| 通道 | 用途 | 锚 |
|---|---|---|
| `inputFrameBoxElement` | **填空**（携带 `data="{…}"` 约束），含 `…Container` / `…Clear` 包装 | `richHtmlUtil.js` 动态创建 |
| `scoreFrameBoxElement` | 数学分数 | `defaultHtml.js` |
| `tableFrameBoxElement` | **富文本内嵌表格** | — |
| `rich-html-resource` | 资源引用 | `richHtmlUtil.js → querySelectorAll('.rich-html-resource')` |

### F-032 公式存储格式

`admin/src/views/question/modules/richHtml/libs/formulaUtil.js`：

- `renderLatexToDom()` 注释：`<latex value="a+b=c"></latex>`；读 `node.getAttribute('value')` → `latex = this.decodeLatex(latex)` → `MQ.MathField(span)` / `MQ.StaticMath(span)`
- `extractLatexFromDom()` 查 `.mq-math-mode`，`latex.setAttribute('value', mathField.latex())`、`latex.setAttribute('fontsize', node.style.fontSize)`
- **有 `decodeLatex` 但无对称的 `encodeLatex` 调用** ⇒ 含 `"` 或 `&` 的公式可能已在损坏
- 字号依赖隐式契约，注释原文：「公式的字体大小，需要预先在外层dom上设置，公式内部都使用相对尺寸」

### F-033 资源引用有三处真值

`questionUtil.js → getRichHtmlStructure()`：`{ text, html, resourceList: [], /* 兼容 */ imgList: [], isHtml }`

提取函数多达 6 个：`getResourceIds` / `getResourceIdsFromRichHtml` / `getResourceListFromPaper` / `getResourceIdsFromPaper` / `getResourceList` / `getResourceListFromRichHtml`。
DOM 侧：`richHtmlUtil.js` → `JSON.parse(dom.getAttribute('data-resource'))`、`doc.getElementById('resource-${id}')`。

### F-034 老数据迁移是运行时惰性的

`questionUtil.js → coverOldData.getValue(val)`：`if (val instanceof Object) return val;` 否则构造 `getRichHtmlStructure()` 并 `structure.text = val`。**仅被 `coverOldData.table()` / `coverOldData.inventory()` 调用** ⇒ 老数据的裸字符串选项只在表格题/量表题两处被转换，且**不回写**。

`// 最少选择minimumCheck项，并兼容旧数据（不存在minimumCheck的情况）` 在 **6 处副本**中出现（`multipleQuestion.vue` / `rankingQuestion.vue` × 三端两树）。

### F-035 `show` → `visiable` 归一：前端每次渲染兜底，数据库从未迁移

eachina 里**四份**几乎逐行相同的实现（`grep -rl "show中的数据按规则合并到visiable中"` 实测）：
- `src/views/volumeLibraryManege/modules/previewQues.vue`
- `src/views/volumeLibraryManege/modules/previewPaper.vue`
- `src/views/volumeLibraryManege/modules/previewModule.vue`
- `src/plugins/eachinaQuestionCore/views/examination/exam.vue` ← **在 submodule 内**

共同注释：`// 1、合并旧规则，show中的数据按规则合并到visiable中`
核心逻辑：`const { show = [], visiable = [] } = option.rules;` → 把 `show` 里不在 `visiable` 的项 `.map(v => ({id:v, visiable:true}))` → `visiable.push(...oldRules)` → `this.$set(option.rules, "visiable", visiable)`

**推论**：线上 paperJson 里 `show`（旧）与 `visiable`（新，且拼写错误）**两种形态并存**；归一发生在前端渲染时、每次都做，且有 4 份可能已漂移的实现。

> **修正记录（2026-07-17 复验）**：初版记为"三份"（源自扫描 agent，其 grep 结果被 head_limit 截断），实测为**四份**，第四份在 submodule 内的 `exam.vue`。
>
> **仍未查清**：admin / answer 是否也有各自的归一实现。

### F-076 填空约束的完整字段（印证 F-031 的隐藏数据通道）

题干 HTML 里的实际形态：
```html
<div class="inputFrameBoxElement" contenteditable="false"
     inputid="03cf6bdf-4dab-4966-b14a-0a5da4608665"
     data="{&quot;type&quot;:2,&quot;style&quot;:1,&quot;width&quot;:120,
            &quot;isNull&quot;:false,&quot;maxDecimalForNumber&quot;:false,
            &quot;minValue&quot;:&quot;&quot;,&quot;maxValue&quot;:&quot;&quot;}">
```

**约束字段全集**：`type, style, width, isNull, maxDecimalForNumber, minValue, maxValue`

- **`isNull`** ⇒ 这就是 F-022d 那个 `isAllSetDataCanBeNull`（"允许为空"）的数据来源
- `inputid` 是填空的唯一 id，与 F-083 的 `blankCodeList[].id` 对应

**跨空校验的真实形态**：
```js
isStrided: true
strideList: [{ value: "【1】≥【2】", select: "【2】", errorMessage: "1 > 2" }]
```
⇒ `【N】` 是填空占位符，表达式交给 mathjs `evaluate()`（印证 F-011 P0-3）。

**填空不只出现在填空题里**（实测）：`type4 填空` 2 个 / **`type5 简答` 1 个** ⇒ 印证 F-029a 错误文案所述"填空题、简答题、各题型内插入的填空"。

### F-077 富文本数据通道的实际使用率

早期两套全题型样本实测：`inputFrameBoxElement` ×9 / `rich-html-resource` ×2 / `data-resource` ×2，当时未覆盖数学分数、内嵌表格和公式。

2026-07-27 复核补充的 `富文本全格式.json`：`inputFrameBoxElement` ×27、`scoreFrameBoxElement` ×2、`tableFrameBoxElement` ×1、`<latex ...>` 起始标签 ×15、`rich-html-resource` ×7。四类通道均已有可读取的真实结构；**样本缺失不再是 DD-UI-03 / DD-ENG-05 的前置阻塞，但精确 schema 与兼容策略仍需在详细设计中验证**。
