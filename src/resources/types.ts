export interface ResourceRef {
    readonly id: string
    readonly type: string
    readonly meta?: Readonly<Record<string, unknown>>
    readonly attributes?: Readonly<Record<string, unknown>>
    readonly [key: string]: unknown
}

export type ResourceStatus =
    'idle' | 'uploading' | 'ready' | 'error' | 'canceled'

export interface ResourceResolver {
    readonly resolve: (resource: ResourceRef) => string | undefined
    readonly reload?: (
        resource: ResourceRef,
    ) => Promise<string | undefined> | string | undefined
}

export interface ResourceUploadHandle {
    readonly uploadId: string
    readonly promise: Promise<ResourceRef>
    readonly cancel: () => void
}

export interface ResourceUploadState {
    readonly uploadId: string
    readonly status: ResourceStatus
    readonly resource?: ResourceRef
    readonly error?: unknown
}
