# @liyun-fe/wj-core

Framework-neutral foundation for the questionnaire runtime.

Step 1 establishes only the package, build, type and validation boundaries. No questionnaire domain API is exported yet; the first real runtime contract is introduced by the Core single-choice stage.

## Development

```sh
npm ci
npm run verify
```

The package is ESM-only and does not depend on Vue, DOM, Editor or UI code.
