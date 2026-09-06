# 04 RichText/editor 详细设计

> 状态：设计中，尚未冻结。本文件承接已确认的总体架构边界；本阶段只设计 `@liyun-fe/editor`，不进入实现。已确认内容如需修改，必须先说明原因、影响和替代方案并重新取得项目负责人确认。

## 1. 设计目标与边界

本阶段为 `@liyun-fe/editor` 建立可实施的详细设计，使同一份富文本内容可以由出题端编辑、答题端轻量展示和交互，并保持 Vue 2.6、Vue 2.7、Vue 3 消费能力。设计必须覆盖四类历史 HTML 数据通道、构建时静态插件、Editor/Readonly/Interactive 三种模式、资源能力注入及真实 tarball 消费。

长期边界保持不变：

- Core 负责题目答案、BlankDefinition、单空校验和跨空规则，不负责富文本编辑或渲染。
- Editor 根能力不依赖 `wj-ui` 或问卷业务。
- `wj-ui` 负责题型外壳，不重新实现富文本编辑内核或 Core 规则。
- Tiptap/ProseMirror 只属于富文本实现，不进入 Core。
- 作答端不得因为展示富文本而加载完整编辑器、历史记录、选区命令或工具栏。

## 2. 第一批确认结论

### 2.1 同包多入口和双 Vue 绑定

`@liyun-fe/editor` 使用共享框架无关内核，并分别提供 Vue 2 与 Vue 3 绑定。首批逻辑入口为：

```text
@liyun-fe/editor
@liyun-fe/editor/plugin
@liyun-fe/editor/vue2
@liyun-fe/editor/vue3
@liyun-fe/editor/viewer/vue2
@liyun-fe/editor/viewer/vue3
@liyun-fe/editor/preset-questionnaire
@liyun-fe/editor/style.css
```

精确入口数量和命名在公共 API 批次统一复核；不得使用通配符导出或公开内部源码路径。

### 2.2 Tiptap Core 作为编辑内核

当前选型方向为基于 Tiptap Core 建立框架无关编辑内核和插件体系，Vue 2/3 绑定分别复用或薄封装官方能力。通用 Extension、Schema、命令、HTML 转换和 ProseMirror Plugin 只实现一次，不按 Vue 版本复制。

该方向在冻结前必须通过 Vue 2.6、2.7、3 和 webpack 4/现代构建消费者 PoC；Tiptap、`@tiptap/pm` 及 Vue 绑定的精确版本、依赖交付方式和是否重导出官方符号尚未冻结。若 PoC 证明版本共存或产物隔离不可接受，再重新比较直接 ProseMirror 方案，不在没有证据时提前放弃 Tiptap。

### 2.3 编辑运行时与轻量 Viewer 分离

Editor 和 Viewer 必须是独立构建图：

```text
出题端：Vue binding -> Tiptap Editor -> 插件/命令 -> 持久化内容
答题端：Viewer binding -> 轻量节点分派/渲染 -> Core Question
```

Viewer 不依赖 Tiptap Editor 或 ProseMirror 编辑模块，不包含历史记录、选区命令和工具栏。作答端只导入 Viewer 子入口。构建门禁必须扫描 Viewer bundle graph，证明没有编辑器依赖穿透。

### 2.4 通用 Editor 与可选问卷 preset

通用能力不默认包含问卷语义。填空、分数框、题内嵌表格和问卷资源节点作为同包可选 `preset-questionnaire` 提供：

```ts
import { createEditor } from '@liyun-fe/editor'
import { questionnairePreset } from '@liyun-fe/editor/preset-questionnaire'
```

普通团队项目不加载该 preset。未注册问卷 preset 时，已存在的问卷节点必须保留原始数据并安全降级，不得静默删除。

### 2.5 问卷 preset 到 Core 的单向可选依赖

依赖方向固定为：

```text
@liyun-fe/wj-core
        ↑ optional peer
@liyun-fe/editor/preset-questionnaire
```

- Editor 根入口、通用插件和普通 Viewer 不导入 Core。
- 只有问卷 preset 使用 Core 公共纯工具和类型，不复制 BlankDefinition、ValidationIssue 或跨空语义。
- `@liyun-fe/wj-core` 在 editor manifest 中作为 optional peer；普通 Editor 用户不需要安装。
- 使用问卷 preset 的消费者必须提供兼容 Core 版本。
- Core 永远不依赖 Editor。
- 上传、资源选择、鉴权和地址解析仍通过宿主能力注入，不因此进入 Core。

## 3. 问卷富文本初步执行链

出题端使用完整 Editor 创建或修改特殊节点，并通过 Core 公共工具校验填空约束及跨空表达式；保存结果仍遵循当前持久化契约。答题端使用轻量 Viewer 根据持久化内容定位特殊节点，将 `blankId` 输入交给 Core Question，并根据 `ValidationIssue.paths` 映射错误；Viewer 不执行单空或跨空规则。

本节只冻结职责方向。持久化 DTO、编辑命令、Viewer 插件协议、错误呈现和资源生命周期将在后续问题中逐项确认。

## 4. 待确认问题

1. RichText 规范文档模型与历史 `text/html/imgList/resourceList/isHtml` 的输入输出边界。
2. 四类历史语义节点的无损导入、规范存储和兼容 HTML 导出策略。
3. 插件身份、版本、冲突、依赖、未知节点和迁移协议。
4. Editor、Readonly、Interactive 与 Viewer 的公共 API 和事件。
5. Vue 2/3 绑定的组件、props、events、slots 和 `v-model` 契约。
6. 工具栏、弹窗与编辑命令的分权。
7. 公式引擎、资源选择/上传/解析/reload 及安全边界。
8. Tiptap 精确版本、打包方式、ES2015 和 webpack 4 门禁。
9. 真实样本、消费者矩阵、测试编号和追踪设计。
