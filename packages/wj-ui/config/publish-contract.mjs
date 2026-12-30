export const publishContract = Object.freeze({
    format: 'wj-publish-contract/v1',
    registry: 'https://registry.npmjs.org/',
    access: 'public',
    scope: '@liyun-fe',
    packageNames: ['@liyun-fe/wj-core', '@liyun-fe/editor', '@liyun-fe/wj-ui'],
    branch: 'main',
    event: 'workflow-dispatch',
    authModes: ['oidc', 'automation-token'],
    externalCapabilities: [
        {
            id: 'npm-scope-access',
            status: 'blocked',
            reason: 'Public npm scope membership and package publish access are not verified.',
            unblock:
                'Verify @liyun-fe organization membership and publish permission for all three package names.',
        },
        {
            id: 'protected-ci-identity',
            status: 'blocked',
            reason: 'No protected release job or npm trusted-publishing identity is connected.',
            unblock:
                'Bind the protected manual release workflow to a least-privilege npm identity with required approval and 2FA policy.',
        },
        {
            id: 'legal-approval',
            status: 'blocked',
            reason: 'The packages remain UNLICENSED and have no approved LICENSE or NOTICE.',
            unblock:
                'Approve legal terms, update the manifest license, and include real LICENSE and NOTICE files.',
        },
    ],
})

export function consumerPublicationFields(manifest) {
    if (manifest.private === true) {
        if (manifest.publishConfig !== undefined) {
            throw new Error(
                'Private onboarding state must not define publishConfig',
            )
        }
        return { private: true }
    }
    if (manifest.private !== false) {
        throw new Error('Package private state must be an explicit boolean')
    }
    if (
        manifest.publishConfig?.registry !== publishContract.registry ||
        manifest.publishConfig?.access !== publishContract.access
    ) {
        throw new Error(
            `Public packages must target ${publishContract.registry} with public access`,
        )
    }
    return {
        private: false,
        publishConfig: {
            registry: publishContract.registry,
            access: publishContract.access,
        },
    }
}
