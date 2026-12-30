import type { CapabilityDescriptor } from './capabilities/types.js'
import {
    createVueBinding,
    type VueBinding,
    type VueBindingEvent,
} from './vue/binding.js'
import type { RichTextValueInput } from './value/factory.js'
import type { RichTextValue } from './value/types.js'

export interface Vue3BindingOptions {
    readonly value: RichTextValue
    readonly emit: VueBindingEvent
    readonly capabilities?: readonly CapabilityDescriptor[]
    readonly context?: unknown
}

export function createVue3Binding(options: Vue3BindingOptions): VueBinding {
    return createVueBinding('editor', 'update:modelValue', options)
}

export function createVue3ReadonlyBinding(
    options: Vue3BindingOptions,
): VueBinding {
    return createVueBinding('readonly', 'update:modelValue', options)
}

export function createVue3ViewerBinding(
    options: Vue3BindingOptions,
): VueBinding {
    return createVueBinding('viewer', 'update:modelValue', options)
}

export function createVue3InteractiveBinding(
    options: Vue3BindingOptions,
): VueBinding {
    return createVueBinding('interactive', 'update:modelValue', options)
}

export type { RichTextValue, RichTextValueInput, VueBinding }
