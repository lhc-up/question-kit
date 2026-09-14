<template>
    <div ref="editor" class="liyun-richtext" :data-mode="mode" />
</template>

<script lang="ts">
import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import { createVueBinding, type VueBinding } from '../vue/binding.js'
import type { RichTextValue } from '../value/types.js'

export default {
    name: 'LiyunRichTextEditor',
    model: { prop: 'value', event: 'input' },
    props: {
        value: { type: Object, required: true },
        capabilities: { type: Array, default: () => [] },
        context: { type: null, default: undefined },
        mode: { type: String, default: 'editor' },
    },
    data() {
        return { binding: null as VueBinding | null }
    },
    mounted() {
        this.binding = createVueBinding(this.mode as EditorMode, 'input', {
            value: this.value as RichTextValue,
            capabilities: this.capabilities as CapabilityDescriptor[],
            context: this.context,
            element: this.$refs.editor,
            onInteraction: (state: unknown) =>
                this.$emit('interaction-state', state),
            emit: this.$emit.bind(this),
        })
    },
    beforeDestroy() {
        this.binding?.dispose()
    },
    methods: {
        updateValue(input: { html: string }) {
            return this.binding?.update(input)
        },
        insertHTML(html: string) {
            return this.binding?.insertHTML(html)
        },
        toggleMark(name: string) {
            return this.binding?.toggleMark(name)
        },
        undo() {
            return this.binding?.undo()
        },
        redo() {
            return this.binding?.redo()
        },
        toggleOrderedList() {
            return this.binding?.toggleOrderedList()
        },
        setIndent(level: number) {
            return this.binding?.setIndent(level)
        },
        setFirstLineIndent(em: number) {
            return this.binding?.setFirstLineIndent(em)
        },
        updateFormula(latex: string) {
            return this.binding?.updateFormula(latex)
        },
        updateFraction(numerator: string, denominator: string) {
            return this.binding?.updateFraction(numerator, denominator)
        },
        insertPlaceholder(id: string) {
            return this.binding?.insertPlaceholder(id)
        },
        insertPinyin(character: string) {
            return this.binding?.insertPinyin(character)
        },
        addAttachment(attachment: Record<string, unknown>) {
            return this.binding?.addAttachment(attachment)
        },
        removeAttachment(id: string) {
            return this.binding?.removeAttachment(id)
        },
        uploadResource(file: unknown, metadata?: Record<string, unknown>) {
            return this.binding?.uploadResource(file, metadata)
        },
        startUpload(file: unknown, metadata?: Record<string, unknown>) {
            return this.binding?.startUpload(file, metadata)
        },
        getUploadState(uploadId: string) {
            return this.binding?.getUploadState(uploadId)
        },
        answer(payload: unknown) {
            this.binding?.answer(payload)
        },
        answerBlank(blankId: string, value: string) {
            return this.binding?.answerBlank(blankId, value)
        },
    },
    watch: {
        value(next: RichTextValue) {
            this.binding?.setValue(next)
        },
    },
}
</script>
