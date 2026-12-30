import type { ResourceRef, ResourceResolver } from './types.js'

export interface ResourceResolverOptions extends ResourceResolver {
    readonly preloaded?: Readonly<Record<string, string>>
}

export function createResourceResolver(
    options: ResourceResolverOptions,
): ResourceResolver {
    const preloaded = new Map(Object.entries(options.preloaded ?? {}))
    return {
        resolve(resource) {
            return preloaded.get(resource.id) ?? options.resolve(resource)
        },
        ...(options.reload === undefined ? {} : { reload: options.reload }),
    }
}

export function preloadResourceUrls(
    resolver: ResourceResolver,
    resources: readonly ResourceRef[],
): Readonly<Record<string, string | undefined>> {
    const result: Record<string, string | undefined> = {}
    for (const resource of resources)
        result[resource.id] = resolver.resolve(resource)
    return Object.freeze(result)
}
