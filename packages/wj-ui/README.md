# @liyun-fe/wj-ui

Cross-version Vue package foundation for questionnaire UI.

Step 1 publishes only the package shell needed to validate the Vue 2.6, Vue 2.7 and Vue 3 build boundary. It does not publish questionnaire types or business components.

## Install

```sh
npm install @liyun-fe/wj-ui vue
```

`@liyun-fe/wj-core` and `@liyun-fe/editor` are installed as runtime dependencies. Vue remains a host-provided peer.

## Import

```js
import { QuestionShell } from '@liyun-fe/wj-ui'
import { QuestionShell as QuestionShellFromSubpath } from '@liyun-fe/wj-ui/shell'
import '@liyun-fe/wj-ui/style.css'
```

Import the stylesheet once in the host application. Both component imports resolve to the same framework-neutral shell facade used by the isolated Vue fixtures.

## Host requirements

- ESM-capable application build
- Vue `~2.6.14 || ~2.7.16 || ^3.5.41`
- Host compilation of published `.vue` files
- One explicit import of `@liyun-fe/wj-ui/style.css`

## Public paths

- `@liyun-fe/wj-ui`
- `@liyun-fe/wj-ui/shell`
- `@liyun-fe/wj-ui/style.css`

## Development

```sh
npm ci
npm run verify
```

## Legal status

This package is licensed under MIT. See `LICENSE` for first-party terms and `NOTICE` for bundled third-party copyright and license notices.
