<template>
  <div
    class="wj-shell"
    :data-question-id="questionId"
    :data-blank-ready="blankBridge ? 'true' : 'false'"
  >
    <slot
      :blank-bridge="blankBridge"
      :interaction-state="blankInteractionState"
      :blank-input="handleBlankInput"
    />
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
    blankAdapter: { type: Object, default: undefined },
  },
  emits: ['interaction-state'],
  data() {
    return {
      blankInteractionState: this.blankAdapter?.getState?.() ?? {
        answers: {},
        diagnostics: [],
      },
    }
  },
  methods: {
    handleBlankInput(event) {
      if (!this.blankAdapter?.onInput) return this.blankInteractionState
      this.blankInteractionState = this.blankAdapter.onInput(event)
      this.$emit('interaction-state', this.blankInteractionState)
      return this.blankInteractionState
    },
  },
}
</script>
