import {
    EDITOR_PLUGIN_PROTOCOL_VERSION,
    type CapabilityDependency,
    type CapabilityDescriptor,
    type CapabilitySetupContext,
    type EditorMode,
} from '../capabilities/types.js'
import { runtimeError } from './diagnostics.js'

const MODES: readonly EditorMode[] = [
    'editor',
    'readonly',
    'interactive',
    'viewer',
]

function isMode(value: unknown): value is EditorMode {
    return typeof value === 'string' && MODES.includes(value as EditorMode)
}

function cloneDescriptor(
    descriptor: CapabilityDescriptor,
): CapabilityDescriptor {
    const clone: Record<string, unknown> = { ...descriptor }
    clone.nodes = Object.freeze([...descriptor.nodes])
    if (descriptor.modes !== undefined)
        clone.modes = Object.freeze([...descriptor.modes])
    return Object.freeze(clone) as CapabilityDescriptor
}

function validateVersion(version: unknown): version is string {
    return (
        typeof version === 'string' &&
        /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u.test(
            version,
        )
    )
}

function parseVersion(version: string): [number, number, number] {
    const match = /^(\d+)\.(\d+)\.(\d+)/u.exec(version)
    return match
        ? [Number(match[1]), Number(match[2]), Number(match[3])]
        : [0, 0, 0]
}

function satisfiesRange(version: string, range: string): boolean {
    const target = parseVersion(version)
    const normalized = range.trim()
    if (normalized === '' || normalized === '*' || normalized === 'latest')
        return true
    const prefix = normalized[0]
    const requested = parseVersion(
        normalized.replace(/^[~^=<>\s]+/u, '').replace(/\.x(?:\.x)?$/u, '.0.0'),
    )
    if (prefix === '^')
        return target[0] === requested[0] && target[1] >= requested[1]
    if (prefix === '~')
        return target[0] === requested[0] && target[1] === requested[1]
    if (normalized.startsWith('>='))
        return (
            target[0] > requested[0] ||
            (target[0] === requested[0] &&
                (target[1] > requested[1] ||
                    (target[1] === requested[1] && target[2] >= requested[2])))
        )
    return (
        target[0] === requested[0] &&
        target[1] === requested[1] &&
        target[2] === requested[2]
    )
}

export interface CapabilityRegistrySnapshot {
    readonly capabilities: readonly CapabilityDescriptor[]
    readonly setup: (
        context: Omit<CapabilitySetupContext, 'capabilities'>,
    ) => readonly (() => void)[]
}

export function createCapabilityRegistry(
    input: readonly CapabilityDescriptor[] = [],
    mode: EditorMode,
): CapabilityRegistrySnapshot {
    if (!Array.isArray(input))
        throw runtimeError(
            'E_CAPABILITIES_INVALID',
            'capabilities must be an array',
        )

    const capabilities = input.map((descriptor) => {
        if (descriptor === null || typeof descriptor !== 'object')
            throw runtimeError(
                'E_CAPABILITY_INVALID',
                'capability descriptor must be an object',
            )
        return descriptor
    })

    const ids = new Set<string>()
    const nodes = new Map<string, string>()
    const normalized = capabilities.map((descriptor) => {
        if (typeof descriptor.id !== 'string' || descriptor.id.trim() === '')
            throw runtimeError(
                'E_CAPABILITY_ID',
                'capability id must be a non-empty string',
            )
        if (ids.has(descriptor.id))
            throw runtimeError(
                'E_CAPABILITY_DUPLICATE',
                `duplicate capability id: ${descriptor.id}`,
                { id: descriptor.id },
            )
        ids.add(descriptor.id)

        if (
            !Number.isInteger(descriptor.protocolVersion) ||
            descriptor.protocolVersion !== EDITOR_PLUGIN_PROTOCOL_VERSION
        )
            throw runtimeError(
                'E_CAPABILITY_PROTOCOL',
                `capability ${descriptor.id} uses unsupported protocol version`,
                {
                    id: descriptor.id,
                    protocolVersion: descriptor.protocolVersion,
                    expected: EDITOR_PLUGIN_PROTOCOL_VERSION,
                },
            )
        if (!validateVersion(descriptor.version))
            throw runtimeError(
                'E_CAPABILITY_VERSION',
                `capability ${descriptor.id} has an invalid version`,
                { id: descriptor.id, version: descriptor.version },
            )
        if (!Array.isArray(descriptor.nodes))
            throw runtimeError(
                'E_CAPABILITY_NODES',
                `capability ${descriptor.id} must declare nodes as an array`,
            )
        for (const node of descriptor.nodes) {
            if (typeof node !== 'string' || node.trim() === '')
                throw runtimeError(
                    'E_CAPABILITY_NODE',
                    `capability ${descriptor.id} declares an invalid node`,
                )
            const owner = nodes.get(node)
            if (owner !== undefined)
                throw runtimeError(
                    'E_CAPABILITY_NODE_CONFLICT',
                    `node ${node} is declared by both ${owner} and ${descriptor.id}`,
                    { node, owners: [owner, descriptor.id] },
                )
            nodes.set(node, descriptor.id)
        }
        if (descriptor.modes !== undefined) {
            if (!Array.isArray(descriptor.modes))
                throw runtimeError(
                    'E_CAPABILITY_MODES',
                    `capability ${descriptor.id} must declare modes as an array`,
                )
            for (const capabilityMode of descriptor.modes) {
                if (!isMode(capabilityMode))
                    throw runtimeError(
                        'E_CAPABILITY_MODE',
                        `capability ${descriptor.id} declares an unsupported mode`,
                    )
            }
            if (!descriptor.modes.includes(mode))
                throw runtimeError(
                    'E_CAPABILITY_MODE',
                    `capability ${descriptor.id} does not support mode ${mode}`,
                )
        }
        if (
            descriptor.setup !== undefined &&
            typeof descriptor.setup !== 'function'
        )
            throw runtimeError(
                'E_CAPABILITY_SETUP',
                `capability ${descriptor.id} setup must be a function`,
            )
        return cloneDescriptor(descriptor)
    })

    const frozenCapabilities = Object.freeze(normalized)
    const versions = new Map(
        frozenCapabilities.map((descriptor) => [
            descriptor.id,
            descriptor.version,
        ]),
    )
    for (const descriptor of frozenCapabilities) {
        if (descriptor.dependencies === undefined) continue
        if (!Array.isArray(descriptor.dependencies))
            throw runtimeError(
                'E_CAPABILITY_DEPENDENCIES',
                `capability ${descriptor.id} dependencies must be an array`,
            )
        for (const dependency of descriptor.dependencies) {
            const dependencyId =
                typeof dependency === 'string'
                    ? dependency
                    : (dependency as CapabilityDependency | null)?.id
            if (typeof dependencyId !== 'string' || dependencyId.trim() === '')
                throw runtimeError(
                    'E_CAPABILITY_DEPENDENCY',
                    `capability ${descriptor.id} declares an invalid dependency`,
                )
            const dependencyVersion = versions.get(dependencyId)
            if (dependencyVersion === undefined)
                throw runtimeError(
                    'E_CAPABILITY_DEPENDENCY_MISSING',
                    `capability ${descriptor.id} requires missing capability ${dependencyId}`,
                    { id: descriptor.id, dependency: dependencyId },
                )
            if (
                typeof dependency !== 'string' &&
                dependency !== null &&
                dependency.range !== undefined &&
                (typeof dependency.range !== 'string' ||
                    !satisfiesRange(dependencyVersion, dependency.range))
            )
                throw runtimeError(
                    'E_CAPABILITY_DEPENDENCY_VERSION',
                    `capability ${descriptor.id} has a dependency version conflict: requires ${dependencyId} ${dependency.range}`,
                    {
                        id: descriptor.id,
                        dependency: dependencyId,
                        required: dependency.range,
                        actual: dependencyVersion,
                    },
                )
        }
    }
    return {
        capabilities: frozenCapabilities,
        setup(context) {
            const disposers: (() => void)[] = []
            try {
                for (const descriptor of frozenCapabilities) {
                    if (descriptor.setup === undefined) continue
                    const result = descriptor.setup({
                        ...context,
                        capabilities: frozenCapabilities,
                    })
                    if (typeof result === 'function') disposers.push(result)
                    else if (result?.dispose !== undefined)
                        disposers.push(result.dispose)
                }
            } catch (error) {
                for (const dispose of disposers.reverse()) dispose()
                throw error
            }
            return Object.freeze(disposers)
        },
    }
}
