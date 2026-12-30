<template>
    <div ref="viewer" class="liyun-richtext" :data-mode="mode" />
</template>

<script lang="ts">
import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import { createVueBinding, type VueBinding } from '../vue/binding.js'
import type { RichTextValue } from '../value/types.js'

export default {
    name: 'LiyunRichTextViewer',
    props: {
        value: { type: Object, required: true },
        capabilities: { type: Array, default: () => [] },
        context: { type: null, default: undefined },
        mode: { type: String, default: 'viewer' },
    },
    data() {
        return { binding: null as VueBinding | null }
    },
    mounted() {
        this.binding = createVueBinding(this.mode as EditorMode, 'input', {
            value: this.value as RichTextValue,
            capabilities: this.capabilities as CapabilityDescriptor[],
            context: this.context,
            element: this.$refs.viewer,
            onAttachmentClick: (attachmentId: string) =>
                this.$emit('attachment-click', attachmentId),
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
        answer(payload: unknown) {
            this.binding?.answer(payload)
        },
    },
    watch: {
        value(next: RichTextValue) {
            this.binding?.setValue(next)
        },
    },
}
</script>
