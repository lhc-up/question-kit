export const changesetContract = Object.freeze({
  format: 'wj-changeset-contract/v1',
  baseBranch: 'main',
  releaseTrigger: 'release-pr-merged',
  ordinaryPullRequestPublishes: false,
  releasePathPrefixes: ['src/'],
  releaseFiles: [
    'config/package-contract.mjs',
    'scripts/build.mjs',
    'scripts/pack.mjs',
    'scripts/package-file-set.mjs',
  ],
  internalPathPrefixes: [
    '.changeset/',
    'config/',
    'docs/',
    'fixtures/',
    'regressions/',
    'scripts/',
    'tests/',
  ],
  internalFiles: [
    '.editorconfig',
    '.gitattributes',
    '.gitignore',
    '.nvmrc',
    'package-lock.json',
  ],
})
