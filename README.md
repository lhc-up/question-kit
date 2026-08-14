# @liyun-fe/wj-core

Framework-neutral foundation for the questionnaire runtime.

Step 1 establishes only the package, build, type and validation boundaries. No questionnaire domain API is exported yet; the first real runtime contract is introduced by the Core single-choice stage.

## Install

```sh
npm install @liyun-fe/wj-core
```

## Import

```js
import * as core from '@liyun-fe/wj-core'
```

The root currently accepts no questionnaire input and exposes no output contract. It is an ESM-only, framework-neutral boundary with no Vue, DOM, Editor or UI dependency.

## Development

```sh
npm ci
npm run verify
```

## Public path

- `@liyun-fe/wj-core`

The root path intentionally exports no business symbols in Step 1. Package smoke imports this path and verifies that boundary.

## Legal status

This private, unreleased package is `UNLICENSED`. No public-use license is granted.
