<template>
  <div
    class="wj-shell"
    :data-question-id="questionId"
    :data-blank-ready="blankBridge ? 'true' : 'false'"
  >
    <slot :blank-bridge="blankBridge" />
  </div>
</template>

<script>
export default {
  name: 'WjQuestionShell',
  props: {
    questionId: { type: String, default: undefined },
    editorContext: { type: Object, default: undefined },
    coreContext: { type: Object, default: undefined },
    diagnostics: { type: Array, default: () => [] },
    blankBridge: { type: Object, default: undefined },
  },
}
</script>
