## 1. 追踪与真实 RED 基线

- [x] 1.1 在 `wj-core` 建立 Step 2 测试元数据与追踪校验，录入 P0S2-R001-R046、P0S2-T001-T103，并将 T003/T024/T037/T038 标记为替代编号而非 skip 测试
- [x] 1.2 准备 design、legacy、regression、generated 四类 fixture，裁剪单选、规则、全格式富文本、跨空和脏数据真实样本并记录来源
- [x] 1.3 为首批公共导出和未实现行为建立真实 RED，证明失败来自能力缺失而非语法、依赖或配置错误

## 2. Schema、身份与原子创建

- [x] 2.1 编写 P0S2-T001-T002、T004-T009、T057-T059 的归一化、枚举、身份、raw、生命周期和实例隔离 RED
- [x] 2.2 实现 PaperInput/RichTextLike、17 种 QuestionType、Page/Question/Option/Blank ID 和规范 Schema 公共类型
- [x] 2.3 实现根严格、节点降级的 Paper/Page/Question Compatibility Adapter 和稳定 normalization diagnostics
- [x] 2.4 实现四类整卷 ID registry、原始路径确定生成、重复首项保留和输入/raw 不回写
- [x] 2.5 实现 QuestionDefinition 内部装配与只注册 SingleChoice 的 QuestionFactory，过滤未知类型且不创建 Stub
- [x] 2.6 实现原子 `createPaper()`、CreatePaperOptions、dispose 和创建失败不返回半成品的生命周期

## 3. 唯一 Schema Visitor

- [x] 3.1 编写 P0S2-T067-T068 的任意深度、稳定顺序、Path 控制、空容器、结构共享和无第二次遍历 RED
- [x] 3.2 实现 PaperInput/PaperSchema 共用的 Schema-aware `visitQuestions()`，支持 enter/exit、remove、replaceWith、skipChildren 和 stop
- [x] 3.3 实现基于 Visitor 的 `removeQuestionsByType()`，验证删除子树、保留空页、悬空规则后续诊断和无 Paragraph runtime
- [x] 3.4 增加生产源码架构检查，阻止新增 walk/traverse/transform 或自行递归 questionList 的第二套题树实现

## 4. HTML 语义解析与 Blank 兼容

- [x] 4.1 将 `parse5@8.0.1` 精确锁定为私有 bundle allowlist 依赖并更新 lockfile、许可证和依赖审计基线
- [ ] 4.2 编写 P0S2-T069-T073、T097-T102 的 HTML fragment、跨平台、职责分离、资源上限和第三方 AST 隔离 RED
- [x] 4.3 实现有界 `parseStemModel()`：parseFragment、Core AST visitor、inputFrameBoxElement/inputid/data 白名单提取和稳定 diagnostics
- [x] 4.4 编写 P0S2-T081-T084 的六类填空、allowEmpty 优先级、历史字段映射和原子约束 RED
- [x] 4.5 实现 BlankDefinition 判别联合和 Blank Compatibility Adapter，覆盖 isNull、maxCharacter、min/max、小数位、decimalNum 与 selectList
- [x] 4.6 实现六类原子填空校验，确保逻辑不依赖 DOM maxlength、控件状态或呈现字段
- [ ] 4.7 增加畸形 HTML、实体、大小写属性、script/事件属性、原型键和超限输入的安全/模糊回归

## 5. 跨空规则编译与求值

- [x] 5.1 将 `jsep@1.4.0` 精确锁定为私有 bundle allowlist 依赖并更新 lockfile、许可证和依赖审计基线
- [x] 5.2 编写 P0S2-T085-T088、T096 的历史操作符、稳定 blankId、白名单 AST、固定资源边界和确定编译结果 RED
- [x] 5.3 实现 strideList Compatibility Adapter、全角/历史运算符归一和 `【N】` 到稳定 blankId 的单次绑定
- [x] 5.4 实现 `compileBlankRelations()`：jsep parse、Core AST 白名单转换、稳定 RuleId、合法 rules 子集和全部结构化 issues
- [x] 5.5 实现 `evaluateBlankRelations()`，覆盖固定数值语义、缺值、动态除零、NaN/Infinity、非布尔结果和全部失败集合
- [x] 5.6 编写并实现 P0S2-T091-T092 的原子优先、参与范围、全部 relation issues、paths 和 legal answer 过滤逻辑
- [ ] 5.7 编写 P0S2-T089-T090、T093-T095 的出题硬门禁参考消费者、运行时脏规则降级、跨平台复用、旧新对拍及宿主 parser 隔离验证
- [ ] 5.8 增加跨空表达式属性、模糊、变异和资源耗尽测试，证明无 eval/new Function/mathjs 动态执行或死循环

## 6. 单选题答案与校验

- [x] 6.1 编写 P0S2-T010-T019、T060-T061 的普通选项、“其他”填空、诊断、状态矩阵、合法投影和 Paper 校验 RED
- [x] 6.2 实现 SingleChoiceDefinition 对题干、选项和启用 otherOptionData 的规范化及 StemModel 组合
- [x] 6.3 实现 SingleChoiceQuestion 题内答案原语、引用隔离、无效部分忽略和逐层 AnswerCommandResult diagnostics
- [x] 6.4 实现 isAnswered/isComplete/validate/getLegalAnswer 的独立计算和稳定全部 issues/paths/message
- [x] 6.5 实现 Paper getAnswers/getLegalAnswers/setAnswers/validate 的可见范围、全量替换、一次重算和临时运行时复用途径

## 7. 跨题 RuleEngine 与事务闭包

- [x] 7.1 编写 P0S2-T025-T029、T062-T065 的 target/visible/relate、otherOption、冲突、optionLogic、级联和隔离 RED
- [x] 7.2 实现 show/visiable 到 visible 的单向兼容，保留 target/visible/relate 规范名称并隔离 ruleList/isMutualRule
- [x] 7.3 实现规则定义提取、来源/目标索引、激活差分和按当前全部激活规则重聚合
- [x] 7.4 实现 target > 显示 > 隐藏 > 初始优先级、同源 optionLogic 分组和跨来源天然 OR
- [x] 7.5 实现 PaperRuntime 稳定事实队列、答案清理回馈、状态签名、收敛上限、循环诊断和最近稳定原子提交
- [x] 7.6 增加多 Paper 并行、未知引用、规则取消、禁用已选项和输入顺序无关的集成/变异测试

## 8. Paper 派生状态与结构命令

- [x] 8.1 编写 P0S2-T020-T023、T030-T036、T039、T066 的答案聚合、必答、进度、双序号、统一 shuffle 和例题前置 RED
- [x] 8.2 实现 Paper/Page 有效参与范围、动态进度分母、零分母和跨页 autoIndex 派生
- [x] 8.3 实现 hasRules/removeAllRules、统一 `shuffle()`、excludeQuestionIds、moveExamplesToFront 和 removeEmptyPages 原子命令
- [x] 8.4 实现确定随机源验证、结构守恒、索引重建和结构变化后的规则/进度/autoIndex 一次重算

## 9. Snapshot、Clock 与结果事件

- [x] 9.1 编写 P0S2-T040-T048 的整树快照、严格结构门槛、题内尽力恢复、引用隔离和 Clock 不回退 RED
- [x] 9.2 实现 PaperSnapshot 创建、page/question 严格结构恢复、option/答案按 ID 尽力恢复和统一派生重算
- [x] 9.3 实现单一内部 Clock、initialTimestamp、绝对 timestamp 和恢复不回退语义
- [x] 9.4 编写 P0S2-T074-T080 的四类事件、通配、合并顺序、无变化、取消、重入、dispose 和 Question 命令事务 RED
- [x] 9.5 实现 Paper 实例订阅注册表、监听者快照、幂等取消和 structure→answer→questionState→progress 提交通知
- [x] 9.6 实现附着 Question 公共命令到 PaperRuntime 的委托，并确保 setAnswers 只调用内部局部原语形成一个事务

## 10. 诊断、异常与公共契约

- [ ] 10.1 编写 P0S2-T049-T056 的失败通道、diagnostic 结构、无累计/全局事件、无 DOM 依赖、公共导出和 tarball 消费 RED
- [ ] 10.2 完成 ValidationIssue、CoreDiagnostic、命令结果和不可恢复异常的类型与出口隔离
- [ ] 10.3 收敛包根 exports 和 `.d.ts`，确保只公开冻结 API，不泄漏 Factory registry、第三方 AST、RuleEngine 图或事务内部类型
- [ ] 10.4 更新 README、CHANGELOG、API baseline 和最小 Node 消费示例，文档调用由实际 tarball 测试执行

## 11. 构建、依赖与跨平台门禁

- [ ] 11.1 为私有 parse5/jsep 增加 Rollup 模块解析与显式 bundle allowlist，证明发布 manifest 不要求消费者安装同名依赖
- [ ] 11.2 增加完整 Rollup 输出 ES2015 转换，保持 ESM/sourcemap 且不注入 core-js 或全局 polyfill
- [ ] 11.3 实现 P0S2-T103 的最终 tarball 语法检查和移除输出转换的负向故障样本
- [ ] 11.4 扩展 dependency/license/bundle graph/publint/package smoke 门禁，覆盖两项私有依赖、传递依赖和公开声明隔离
- [ ] 11.5 建立隔离 Node、浏览器和小程序兼容消费者，执行 P0S2-T054-T056、T071、T073、T093、T098-T101 的同 fixture 对拍

## 12. 最终保真与交付

- [ ] 12.1 执行全部 99 个适用 P0S2 测试并生成测试台账，明确 T003/T024/T037/T038 的替代依据且无 skip/pending/fail
- [ ] 12.2 运行 lint、format check、typecheck、unit、mutation/fuzz、build、API、dependency/license、npm pack 和全部隔离消费者门禁
- [ ] 12.3 对 P0S2-R001-R046、七份 capability specs、实现文件和 P0S2-T001-T103 做双向保真审计，修复所有缺口
- [ ] 12.4 在干净工作树和全新安装环境复跑最终 tarball，记录提交、包哈希、测试数量、阻塞外部项和可恢复故障证据
- [ ] 12.5 更新 OpenSpec tasks、追踪矩阵和当前进度，只在证据齐全且无未解释失败时提交 Step 2 完成确认
