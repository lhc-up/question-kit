import type { ResourceRef, ResourceResolver, ResourceStatus } from './types.js'

export interface ResourceState {
    readonly resource: ResourceRef
    readonly status: ResourceStatus
    readonly url?: string
    readonly error?: unknown
}

export interface ResourceStateStore {
    readonly get: (resource: ResourceRef) => ResourceState
    readonly resolve: (resource: ResourceRef) => ResourceState
    readonly reload: (resource: ResourceRef) => Promise<ResourceState>
    readonly markUploading: (resource: ResourceRef) => ResourceState
    readonly cancel: (resource: ResourceRef) => ResourceState
}

function state(
    resource: ResourceRef,
    status: ResourceStatus,
    url?: string,
    error?: unknown,
): ResourceState {
    return Object.freeze({
        resource,
        status,
        ...(url === undefined ? {} : { url }),
        ...(error === undefined ? {} : { error }),
    })
}

export function createResourceStateStore(
    resolver: ResourceResolver,
): ResourceStateStore {
    const states = new Map<string, ResourceState>()
    const get = (resource: ResourceRef): ResourceState =>
        states.get(resource.id) ?? state(resource, 'idle')
    const set = (next: ResourceState): ResourceState => {
        states.set(next.resource.id, next)
        return next
    }
    return {
        get,
        resolve(resource) {
            try {
                const url = resolver.resolve(resource)
                return set(
                    url === undefined
                        ? state(
                              resource,
                              'error',
                              undefined,
                              new Error('resource URL unavailable'),
                          )
                        : state(resource, 'ready', url),
                )
            } catch (error) {
                return set(state(resource, 'error', undefined, error))
            }
        },
        async reload(resource) {
            if (resolver.reload === undefined) {
                return set(
                    state(
                        resource,
                        'error',
                        undefined,
                        new Error('resource reload unavailable'),
                    ),
                )
            }
            try {
                const url = await resolver.reload(resource)
                return set(
                    url === undefined
                        ? state(
                              resource,
                              'error',
                              undefined,
                              new Error('resource URL unavailable'),
                          )
                        : state(resource, 'ready', url),
                )
            } catch (error) {
                return set(state(resource, 'error', undefined, error))
            }
        },
        markUploading(resource) {
            return set(state(resource, 'uploading'))
        },
        cancel(resource) {
            return set(state(resource, 'canceled'))
        },
    }
}
