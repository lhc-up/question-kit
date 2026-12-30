import type { CapabilityDescriptor } from './capabilities/types.js'
import {
    createVueBinding,
    type VueBinding,
    type VueBindingEvent,
} from './vue/binding.js'
import type { RichTextValue } from './value/types.js'
import type { RichTextValueInput } from './value/factory.js'

export interface Vue2BindingOptions {
    readonly value: RichTextValue
    readonly emit: VueBindingEvent
    readonly capabilities?: readonly CapabilityDescriptor[]
    readonly context?: unknown
}

export function createVue2Binding(options: Vue2BindingOptions): VueBinding {
    return createVueBinding('editor', 'input', options)
}

export function createVue2ReadonlyBinding(
    options: Vue2BindingOptions,
): VueBinding {
    return createVueBinding('readonly', 'input', options)
}

export function createVue2ViewerBinding(
    options: Vue2BindingOptions,
): VueBinding {
    return createVueBinding('viewer', 'input', options)
}

export function createVue2InteractiveBinding(
    options: Vue2BindingOptions,
): VueBinding {
    return createVueBinding('interactive', 'input', options)
}

export type { RichTextValue, RichTextValueInput, VueBinding }
