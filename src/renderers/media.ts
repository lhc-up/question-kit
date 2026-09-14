import type { ResourceRef, ResourceStatus } from '../resources/types.js'
import type { ResourceStateStore } from '../resources/state.js'

export interface MediaNodeInput {
    readonly type: 'image' | 'audio' | 'video'
    readonly attrs?: Readonly<Record<string, unknown>>
}

export interface MediaRenderModel {
    readonly type: MediaNodeInput['type']
    readonly resourceId: string
    readonly status: ResourceStatus
    readonly url?: string
    readonly attributes: Readonly<Record<string, unknown>>
}

export function renderMediaNode(
    node: MediaNodeInput,
    stateStore: ResourceStateStore,
): MediaRenderModel {
    const attrs = node.attrs ?? {}
    const resourceId =
        typeof attrs.resourceId === 'string' ? attrs.resourceId : ''
    const resource: ResourceRef = {
        id: resourceId,
        type: node.type,
    }
    const state = stateStore.resolve(resource)
    return Object.freeze({
        type: node.type,
        resourceId,
        status: state.status,
        ...(state.url === undefined ? {} : { url: state.url }),
        attributes: Object.freeze({ ...attrs }),
    })
}
