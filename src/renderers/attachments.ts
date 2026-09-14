import type { Attachment } from '../value/types.js'
import type { ResourceStateStore } from '../resources/state.js'

export interface AttachmentRenderModel extends Attachment {
    readonly status: import('../resources/types.js').ResourceStatus
    readonly url?: string
}

export function renderAttachment(
    attachment: Attachment,
    stateStore: ResourceStateStore,
): AttachmentRenderModel {
    const state = stateStore.resolve({
        ...attachment,
        type: 'attachment',
    })
    return Object.freeze({
        ...attachment,
        status: state.status,
        ...(state.url === undefined ? {} : { url: state.url }),
    })
}
