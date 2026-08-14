# @liyun-fe/editor

Framework-neutral foundation for the shared editor package.

Step 1 establishes only the package, build, type and validation boundaries. No editor kernel, questionnaire model or Vue adapter is exported yet.

## Install

```sh
npm install @liyun-fe/editor
```

## Import

```js
import * as editor from '@liyun-fe/editor'
```

The root currently exposes no editor input or output contract. It is ESM-only, contains no questionnaire business dependency and keeps any optional framework adapter outside the framework-neutral kernel boundary.

## Development

```sh
npm ci
npm run verify
```

## Public path

- `@liyun-fe/editor`

The root path intentionally exports no editor symbols in Step 1. Package smoke imports this path and verifies that boundary.

## Legal status

This private, unreleased package is `UNLICENSED`. No public-use license is granted.
