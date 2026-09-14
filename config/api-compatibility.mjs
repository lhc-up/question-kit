import assert from 'node:assert/strict'
import { parse, subset, validRange } from 'semver'

const impactRank = { none: 0, patch: 1, additive: 2, breaking: 3 }
const changesetRank = { none: 0, patch: 1, minor: 2, major: 3 }

function keyed(items = [], key) {
    return new Map(items.map((item) => [key(item), item]))
}

function addChange(changes, impact, kind, details = {}) {
    changes.push({ impact, kind, ...details })
}

function unionMembers(type) {
    return new Set(type.split('|').map((member) => member.trim()))
}

function isProperSubset(left, right) {
    return (
        left.size < right.size && [...left].every((value) => right.has(value))
    )
}

function compareNamedItems({
    previous,
    current,
    key,
    removedKind,
    addedKind,
    changes,
}) {
    const previousItems = keyed(previous, key)
    const currentItems = keyed(current, key)
    for (const [name] of previousItems) {
        if (!currentItems.has(name))
            addChange(changes, 'breaking', removedKind, { name })
    }
    for (const [name] of currentItems) {
        if (!previousItems.has(name))
            addChange(changes, 'additive', addedKind, { name })
    }
    return { previousItems, currentItems }
}

export function compareApiBaselines(previous, current) {
    assert.equal(previous.format, 'wj-public-api-baseline/v1')
    assert.equal(current.format, previous.format)
    assert.equal(current.package, previous.package)
    const changes = []

    const exportComparison = compareNamedItems({
        previous: Object.keys(previous.exports).map((publicPath) => ({
            publicPath,
        })),
        current: Object.keys(current.exports).map((publicPath) => ({
            publicPath,
        })),
        key: (entry) => entry.publicPath,
        removedKind: 'export-subpath-removed',
        addedKind: 'export-subpath-added',
        changes,
    })
    for (const publicPath of exportComparison.previousItems.keys()) {
        if (
            exportComparison.currentItems.has(publicPath) &&
            JSON.stringify(previous.exports[publicPath]) !==
                JSON.stringify(current.exports[publicPath])
        ) {
            addChange(changes, 'breaking', 'export-target-changed', {
                publicPath,
            })
        }
    }

    const previousRuntime = keyed(
        previous.runtimeExports.flatMap((entry) =>
            entry.names.map((name) => ({ publicPath: entry.publicPath, name })),
        ),
        (entry) => `${entry.publicPath}:${entry.name}`,
    )
    const currentRuntime = keyed(
        current.runtimeExports.flatMap((entry) =>
            entry.names.map((name) => ({ publicPath: entry.publicPath, name })),
        ),
        (entry) => `${entry.publicPath}:${entry.name}`,
    )
    for (const [key, entry] of previousRuntime) {
        if (!currentRuntime.has(key))
            addChange(changes, 'breaking', 'runtime-export-removed', entry)
    }
    for (const [key, entry] of currentRuntime) {
        if (!previousRuntime.has(key))
            addChange(changes, 'additive', 'runtime-export-added', entry)
    }

    const declarationKey = (entry) => `${entry.publicPath}:${entry.name}`
    const previousDeclarations = keyed(
        previous.declarations.flatMap((entry) =>
            entry.symbols.map((symbol) => ({
                publicPath: entry.publicPath,
                ...symbol,
            })),
        ),
        declarationKey,
    )
    const currentDeclarations = keyed(
        current.declarations.flatMap((entry) =>
            entry.symbols.map((symbol) => ({
                publicPath: entry.publicPath,
                ...symbol,
            })),
        ),
        declarationKey,
    )
    for (const [key, symbol] of previousDeclarations) {
        const next = currentDeclarations.get(key)
        if (!next) {
            addChange(changes, 'breaking', 'declaration-export-removed', symbol)
            continue
        }
        if (next.type !== symbol.type) {
            const narrowed = isProperSubset(
                unionMembers(next.type),
                unionMembers(symbol.type),
            )
            addChange(
                changes,
                'breaking',
                narrowed ? 'type-narrowed' : 'type-changed',
                {
                    publicPath: symbol.publicPath,
                    name: symbol.name,
                    previousType: symbol.type,
                    currentType: next.type,
                },
            )
        }
    }
    for (const [key, symbol] of currentDeclarations) {
        if (!previousDeclarations.has(key)) {
            addChange(changes, 'additive', 'declaration-export-added', symbol)
        }
    }

    const cssComparison = compareNamedItems({
        previous: previous.cssEntries,
        current: current.cssEntries,
        key: (entry) => entry.publicPath,
        removedKind: 'css-entry-removed',
        addedKind: 'css-entry-added',
        changes,
    })
    for (const [publicPath, entry] of cssComparison.previousItems) {
        const next = cssComparison.currentItems.get(publicPath)
        if (next && next.sha256 !== entry.sha256) {
            addChange(changes, 'patch', 'css-content-changed', { publicPath })
        }
    }

    const peerNames = new Set([
        ...Object.keys(previous.peerDependencies),
        ...Object.keys(current.peerDependencies),
    ])
    for (const name of peerNames) {
        const previousRange = previous.peerDependencies[name]
        const currentRange = current.peerDependencies[name]
        if (previousRange === currentRange) continue
        if (!previousRange) {
            addChange(changes, 'breaking', 'required-peer-added', {
                name,
                currentRange,
            })
            continue
        }
        if (!currentRange) {
            addChange(changes, 'additive', 'required-peer-removed', {
                name,
                previousRange,
            })
            continue
        }
        assert.ok(validRange(previousRange) && validRange(currentRange))
        const narrows =
            subset(currentRange, previousRange) &&
            !subset(previousRange, currentRange)
        const expands =
            subset(previousRange, currentRange) &&
            !subset(currentRange, previousRange)
        addChange(
            changes,
            narrows || !expands ? 'breaking' : 'additive',
            narrows
                ? 'peer-range-narrowed'
                : expands
                  ? 'peer-range-expanded'
                  : 'peer-range-changed',
            {
                name,
                previousRange,
                currentRange,
            },
        )
    }

    const impact = changes.reduce(
        (highest, change) =>
            impactRank[change.impact] > impactRank[highest]
                ? change.impact
                : highest,
        'none',
    )
    return {
        format: 'wj-api-compatibility-diff/v1',
        package: current.package,
        impact,
        changes,
    }
}

export function requiredChangesetLevel(impact, currentVersion) {
    if (impact === 'none') return 'none'
    if (impact === 'patch') return 'patch'
    if (impact === 'additive') return 'minor'
    assert.equal(impact, 'breaking')
    const version = parse(currentVersion)
    assert.ok(version)
    return version.major === 0 ? 'minor' : 'major'
}

export function validateChangesetLevel({ diff, currentVersion, actualLevel }) {
    const requiredLevel = requiredChangesetLevel(diff.impact, currentVersion)
    assert.ok(
        actualLevel in changesetRank,
        `unknown Changeset level ${actualLevel}`,
    )
    assert.ok(
        changesetRank[actualLevel] >= changesetRank[requiredLevel],
        `API ${diff.impact} change requires at least a ${requiredLevel} Changeset; received ${actualLevel}`,
    )
    return { status: 'pass', requiredLevel, actualLevel }
}
