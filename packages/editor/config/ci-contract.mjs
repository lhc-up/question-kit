export const ciContract = {
    stages: [
        {
            name: 'ci',
            args: ['ci', '--ignore-scripts', '--no-audit', '--no-fund'],
        },
        { name: 'verify', args: ['run', 'verify'] },
    ],
    externalCapabilities: [
        {
            id: 'linux-ci',
            status: 'blocked',
            reason: 'No company Linux CI runner is connected to this repository.',
            unblock:
                'Select the company CI provider, run ci:local on its Node 24 Linux runner, and retain the job URL and commit.',
        },
        {
            id: 'branch-protection',
            status: 'blocked',
            reason: 'No remote default-branch protection API or permission is available.',
            unblock:
                'Connect the remote repository and verify required checks, no direct push, no force push, and audited administrator bypass.',
        },
        {
            id: 'platform-online-scan',
            status: 'blocked',
            reason: 'No company CI security or supply-chain scan is configured.',
            unblock:
                'Provide the approved scanner and policy, invoke it after ci:local, and retain the platform result without replacing local audit evidence.',
        },
    ],
}
