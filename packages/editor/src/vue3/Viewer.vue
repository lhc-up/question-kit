<template>
    <div ref="viewer" class="liyun-richtext" :data-mode="mode" />
</template>

<script lang="ts">
import { defineComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import { createVueBinding, type VueBinding } from '../vue/binding.js'
import type { RichTextValue } from '../value/types.js'

export default defineComponent({
    name: 'LiyunRichTextViewer',
    props: {
        modelValue: { type: Object, required: true },
        capabilities: { type: Array, default: () => [] },
        context: { type: null, default: undefined },
        mode: { type: String, default: 'viewer' },
    },
    emits: ['update:modelValue', 'answer', 'attachment-click'],
    setup(props, { emit }) {
        const viewer = ref<HTMLElement | null>(null)
        const binding = ref<VueBinding | null>(null)
        onMounted(() => {
            binding.value = createVueBinding(
                props.mode as EditorMode,
                'update:modelValue',
                {
                    value: props.modelValue as RichTextValue,
                    capabilities: props.capabilities as CapabilityDescriptor[],
                    context: props.context,
                    element: viewer.value,
                    onAttachmentClick: (attachmentId) =>
                        emit('attachment-click', attachmentId),
                    emit,
                },
            )
        })
        watch(
            () => props.modelValue,
            (next) => binding.value?.setValue(next as RichTextValue),
        )
        onBeforeUnmount(() => binding.value?.dispose())
        return {
            binding,
            viewer,
            updateValue: (input: { html: string }) =>
                binding.value?.update(input),
            answer: (payload: unknown) => binding.value?.answer(payload),
        }
    },
})
</script>
