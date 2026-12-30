import { compare, parse, valid } from 'semver'

export const releaseContract = Object.freeze({
    format: 'wj-release-contract/v1',
    initialStableVersion: '0.0.1',
    allowedDistTags: ['alpha', 'rc', 'latest'],
    forbiddenPrereleaseIdentifiers: ['beta'],
    gitTagFormat: '<package-name>@<version>',
    preflightStages: [
        { id: 'verify', capability: 'local', command: 'npm run verify' },
        { id: 'pack', capability: 'local', command: 'npm run pack' },
        {
            id: 'package-smoke',
            capability: 'local',
            command: 'npm run package:smoke',
        },
        { id: 'downstream', capability: 'cross-repository', task: 'TASK034' },
        {
            id: 'consumer-fixtures',
            capability: 'cross-repository',
            task: 'TASK034',
        },
        { id: 'changelog', capability: 'local' },
        { id: 'git-tag-plan', capability: 'local' },
        { id: 'npm-access', capability: 'external', task: 'TASK033' },
    ],
    postPublishStages: [
        {
            id: 'registry-verification',
            command: 'npm run release:verify-published',
            task: 'TASK035',
        },
        { id: 'git-tag', after: 'registry-verification', task: 'TASK035' },
        { id: 'remote-release', after: 'git-tag', task: 'TASK035' },
    ],
})

function releaseError(message) {
    throw new Error(`Invalid release plan: ${message}`)
}

function coreVersion(version) {
    return `${version.major}.${version.minor}.${version.patch}`
}

export function classifyReleaseVersion(version) {
    if (valid(version) !== version)
        releaseError(`${version} is not canonical SemVer`)
    const parsed = parse(version)
    if (!parsed) releaseError(`${version} cannot be parsed`)

    if (parsed.prerelease.length === 0) {
        if (compare(version, releaseContract.initialStableVersion) < 0) {
            releaseError(`${version} precedes the initial stable version`)
        }
        return {
            version,
            channel: 'latest',
            phase: 'stable',
            coreVersion: coreVersion(parsed),
        }
    }

    if (
        parsed.prerelease.length !== 2 ||
        typeof parsed.prerelease[0] !== 'string' ||
        typeof parsed.prerelease[1] !== 'number'
    ) {
        releaseError(`${version} must use <channel>.<non-negative integer>`)
    }

    const [channel, prereleaseNumber] = parsed.prerelease
    if (releaseContract.forbiddenPrereleaseIdentifiers.includes(channel)) {
        releaseError(`${channel} is not an allowed release channel`)
    }
    if (
        !releaseContract.allowedDistTags.includes(channel) ||
        channel === 'latest'
    ) {
        releaseError(`${channel} is not an allowed prerelease channel`)
    }

    const baseVersion = coreVersion(parsed)
    if (
        channel === 'alpha' &&
        baseVersion !== releaseContract.initialStableVersion
    ) {
        releaseError(
            `alpha must target ${releaseContract.initialStableVersion}`,
        )
    }
    if (
        channel === 'rc' &&
        compare(baseVersion, releaseContract.initialStableVersion) <= 0
    ) {
        releaseError('rc is only available after the initial stable version')
    }

    return {
        version,
        channel,
        phase: 'prerelease',
        prereleaseNumber,
        coreVersion: baseVersion,
    }
}

function validateTransition(currentVersion, target) {
    if (currentVersion === '0.0.0') {
        if (target.channel !== 'alpha' || target.prereleaseNumber !== 0) {
            releaseError('the first release must be 0.0.1-alpha.0')
        }
        return
    }

    const current = classifyReleaseVersion(currentVersion)
    if (compare(target.version, current.version) <= 0) {
        releaseError('target version must be greater than the current version')
    }

    if (current.channel === 'alpha') {
        if (
            target.coreVersion !== current.coreVersion ||
            !['alpha', 'latest'].includes(target.channel)
        ) {
            releaseError('alpha may only advance within 0.0.1 or become 0.0.1')
        }
        return
    }

    if (current.channel === 'rc') {
        if (
            target.coreVersion !== current.coreVersion ||
            !['rc', 'latest'].includes(target.channel)
        ) {
            releaseError(
                'rc may only advance within its target version or become stable',
            )
        }
        return
    }

    if (target.channel === 'alpha') {
        releaseError('alpha is not available after the initial stable version')
    }
}

export function planRelease({
    packageName,
    currentVersion,
    targetVersion,
    requestedDistTag,
}) {
    if (!packageName) releaseError('packageName is required')
    const target = classifyReleaseVersion(targetVersion)
    validateTransition(currentVersion, target)
    if (requestedDistTag && requestedDistTag !== target.channel) {
        releaseError(
            `dist-tag ${requestedDistTag} does not match ${target.channel} for ${targetVersion}`,
        )
    }

    return {
        format: releaseContract.format,
        packageName,
        currentVersion,
        targetVersion,
        phase: target.phase,
        distTag: target.channel,
        gitTag: `${packageName}@${targetVersion}`,
        preflightStages: releaseContract.preflightStages,
        postPublishStages: releaseContract.postPublishStages,
    }
}
