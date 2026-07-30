# Refactor Stage Governance Implementation Plan

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** Synchronize all active planning and architecture documents to the approved nine-step roadmap and isolate Step 1 discussion from later-stage details.

**Architecture:** The approved stage-governance design is the source for phase ownership and discussion timing. Existing architecture decisions remain frozen; this change updates process, status, indexes, and issue ownership without changing product contracts.

**Tech Stack:** Markdown, PowerShell, Git, ripgrep

---

### Task 1: Convert the Existing Discussion File into the Cross-Stage Decision Record

**Files:**
- Rename: `docs/plans/2026-07-28-phase0-step1-detailed-design-discussion.md`
- To: `docs/plans/2026-07-28-cross-stage-design-decision-record.md`
- Modify: `docs/plans/2026-07-28-cross-stage-design-decision-record.md`

**Step 1: Find all references before the rename**

Run: `rg -n "2026-07-28-phase0-step1-detailed-design-discussion|Step 1 详细设计讨论" docs`

Expected: the current discussion file and every inbound reference are listed.

**Step 2: Rename and reframe the document**

Rename the file, change its title and status, and state that it is a cross-stage fact and decision dictionary rather than a Step 1 design or gate document. Preserve all historical content.

**Step 3: Add stage ownership to the review record**

Add the findings from the approved governance design §10, including the narrowed IM-24 conclusion.

**Step 4: Update inbound references**

Update active docs to point to the new path and name. Do not rewrite historical quotations that intentionally preserve an old filename unless they are active navigation links.

**Step 5: Verify the rename**

Run: `rg -n "2026-07-28-phase0-step1-detailed-design-discussion" docs`

Expected: no active reference remains.

### Task 2: Replace the Five-Step Phase 0 Process with the Approved Roadmap

**Files:**
- Modify: `docs/plans/2026-07-27-phase0-implementation-process-design.md`

**Step 1: Locate old step definitions**

Run: `rg -n "五步划分|### Step [1-9]|Step 3 与 Step 4|Step 5" docs/plans/2026-07-27-phase0-implementation-process-design.md`

Expected: the old five-step section, dependencies, and next-action text are listed.

**Step 2: Replace the roadmap and dependency graph**

Write the nine approved steps, their scope, exclusions, discussion opening time, direct dependencies, deliverables, and exit gates. Preserve the standard design/test/OpenSpec/TDD process unless a stage-number reference must change.

**Step 3: Encode the Core/UI feedback rule**

State that Step 2 and Step 3 complete the single-choice scope only. Step 7 may revise non-architectural Core/UI details based on new type evidence, with design synchronization and regression of all completed types.

**Step 4: Verify old process language is gone**

Run: `rg -n "Phase 0 五步|Step 3 与 Step 4.*并行|Step 5.*Phase 0 收口" docs/plans/2026-07-27-phase0-implementation-process-design.md`

Expected: no obsolete five-step process statement remains.

### Task 3: Synchronize Progress and Architecture Indexes

**Files:**
- Modify: `docs/00-重构进度.md`
- Modify: `docs/03-架构设计.md`
- Modify: `docs/03-架构设计-core.md`
- Modify: `docs/03-架构设计-ui.md`

**Step 1: Update the active progress route**

Replace obsolete Phase 0 sub-milestones with the nine-step route. Keep legacy estimates clearly marked as historical or pending re-estimation.

**Step 2: Update detailed-design timing indexes**

Map engineering items to Step 1, single-choice Core items to Step 2, the single UI document to Step 3, rich text to Step 4, type expansion to Step 7, and host integration to Steps 6/9.

**Step 3: Remove the standalone Coding design implication**

Make Coding an internal cross-layer module of the single Step 3 UI design. Per-type Coding details remain with each Step 7 type expansion.

**Step 4: Verify stage references**

Run: `rg -n "Step [1-9]|P0-[0-9]|DD-(ENG|UI|INT)" docs/00-重构进度.md docs/03-架构设计*.md`

Expected: active indexes agree with the approved roadmap; retained legacy identifiers are explicitly marked as mappings rather than execution order.

### Task 4: Synchronize Review Status and Issue Ownership

**Files:**
- Modify: `docs/04-架构评审报告.md`
- Modify: `docs/02-重构决策.md`

**Step 1: Record the scope correction**

State that architecture mapping is complete but formal detailed-design completeness is not yet established. Replace any active unconditional “no omissions” statement.

**Step 2: Record issue ownership**

Add the nine findings from the approved governance design §10 with their blocking stage and required closure point.

**Step 3: Preserve frozen product decisions**

Do not change D-001 through D-109 product contracts. Only update process-stage references and governance wording.

**Step 4: Verify the correction**

Run: `rg -n "无遗漏|IM-24|fixture|Node ESM|HTML.*安全|postMessage|性能基线|registry onboarding" docs/02-重构决策.md docs/04-架构评审报告.md`

Expected: every finding has a stage owner, and no active statement equates discussion coverage with complete detailed design.

### Task 5: Repository-Wide Consistency Verification

**Files:**
- Verify: `docs/**/*.md`

**Step 1: Check discussion-file references**

Run: `rg -n "2026-07-28-phase0-step1-detailed-design-discussion" docs`

Expected: no active reference remains.

**Step 2: Check roadmap consistency**

Run: `rg -n "Phase 0 五步|Step 5：题型扩面|Step 3：core 与 adapter 全面硬化" docs`

Expected: obsolete active roadmap text is absent or explicitly labeled historical.

**Step 3: Check Step 1 scope isolation**

Run: `rg -n "Step 1.*(Coding|Excel|富文本|题型 Schema|RuleEngine)" docs/plans docs/00-重构进度.md`

Expected: matches describe exclusions or cross-stage indexing, not Step 1 deliverables or gates.

**Step 4: Review the final diff**

Run: `git diff --check`

Expected: exit code 0 with no whitespace errors.

Run: `git diff -- docs`

Expected: only stage governance, paths, indexes, and issue ownership change; frozen product contracts remain intact.
