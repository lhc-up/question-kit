# @liyun-fe/wj-ui

Cross-version Vue package foundation for questionnaire UI.

Step 1 publishes only the package shell needed to validate the Vue 2.6, Vue 2.7 and Vue 3 build boundary. It does not publish questionnaire types or business components.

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
