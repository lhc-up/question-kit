<template>
    <div ref="editor" class="liyun-richtext" :data-mode="mode" />
</template>

<script lang="ts">
import { defineComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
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
    emits: ['update:modelValue', 'answer', 'interaction-state'],
    setup(props, { emit }) {
        const editor = ref<HTMLElement | null>(null)
        const binding = ref<VueBinding | null>(null)
        onMounted(() => {
            binding.value = createVueBinding(
                props.mode as EditorMode,
                'update:modelValue',
                {
                    value: props.modelValue as RichTextValue,
                    capabilities: props.capabilities as CapabilityDescriptor[],
                    context: props.context,
                    element: editor.value,
                    onInteraction: (state) => emit('interaction-state', state),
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
            editor,
            updateValue: (input: { html: string }) =>
                binding.value?.update(input),
            insertHTML: (html: string) => binding.value?.insertHTML(html),
            toggleMark: (name: string) => binding.value?.toggleMark(name),
            undo: () => binding.value?.undo(),
            redo: () => binding.value?.redo(),
            toggleOrderedList: () => binding.value?.toggleOrderedList(),
            setIndent: (level: number) => binding.value?.setIndent(level),
            setFirstLineIndent: (em: number) =>
                binding.value?.setFirstLineIndent(em),
            updateFormula: (latex: string) =>
                binding.value?.updateFormula(latex),
            updateFraction: (numerator: string, denominator: string) =>
                binding.value?.updateFraction(numerator, denominator),
            insertPlaceholder: (id: string) =>
                binding.value?.insertPlaceholder(id),
            insertPinyin: (character: string) =>
                binding.value?.insertPinyin(character),
            addAttachment: (attachment: Record<string, unknown>) =>
                binding.value?.addAttachment(attachment),
            removeAttachment: (id: string) =>
                binding.value?.removeAttachment(id),
            uploadResource: (
                file: unknown,
                metadata?: Record<string, unknown>,
            ) => binding.value?.uploadResource(file, metadata),
            startUpload: (file: unknown, metadata?: Record<string, unknown>) =>
                binding.value?.startUpload(file, metadata),
            getUploadState: (uploadId: string) =>
                binding.value?.getUploadState(uploadId),
            answer: (payload: unknown) => binding.value?.answer(payload),
            answerBlank: (blankId: string, value: string) =>
                binding.value?.answerBlank(blankId, value),
        }
    },
})
</script>
