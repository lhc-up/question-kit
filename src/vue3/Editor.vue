<template>
  <div class="liyun-richtext" :data-mode="mode">
    {{ binding ? binding.value.text : modelValue.text }}
  </div>
</template>

<script lang="ts">
import { defineComponent, onBeforeUnmount, ref, watch } from 'vue'
import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import { createVueBinding, type VueBinding } from '../vue/binding.js'
import type { RichTextValue } from '../value/types.js'

export default defineComponent({
  name: 'LiyunRichTextEditor',
  props: {
    modelValue: { type: Object, required: true },
    capabilities: { type: Array, default: () => [] },
    context: { type: null, default: undefined },
    mode: { type: String, default: 'editor' },
  },
  emits: ['update:modelValue', 'answer'],
  setup(props, { emit }) {
    const binding = ref<VueBinding | null>(
      createVueBinding(props.mode as EditorMode, 'update:modelValue', {
        value: props.modelValue as RichTextValue,
        capabilities: props.capabilities as CapabilityDescriptor[],
        context: props.context,
        emit,
      }),
    )
    watch(
      () => props.modelValue,
      (next) => binding.value?.setValue(next as RichTextValue),
    )
    onBeforeUnmount(() => binding.value?.dispose())
    return {
      binding,
      updateValue: (input: { html: string }) => binding.value?.update(input),
      answer: (payload: unknown) => binding.value?.answer(payload),
    }
  },
})
</script>
