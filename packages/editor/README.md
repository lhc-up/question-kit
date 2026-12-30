# @liyun-fe/editor

Framework-neutral foundation for the shared editor package.

The foundation publishes immutable `RichTextValue` contracts and a framework-neutral runtime. Editor, Viewer, Readonly, and Interactive modes share one static capability protocol; capabilities are validated before an instance is created and cannot be registered afterwards.

## Install

```sh
npm install @liyun-fe/editor
```

## Import

```ts
import {
    createRichTextValue,
    type RichTextValue,
    type ResourceRef,
} from '@liyun-fe/editor'

const value: RichTextValue = createRichTextValue({
    html: '<p>Hello</p>',
    resources: [] as ResourceRef[],
})
```

`RichTextValue` is the object persisted inside a question JSON document. It contains canonical `html`, derived plain `text`, object-level `resources` and `attachments`, plus versioned extension data. Inputs are cloned and deeply frozen; runtime-only fields such as ProseMirror documents, answers, temporary URLs and credentials are never part of the value.

The planned runtime entry point is synchronous and uses explicit capability descriptors:

```ts
import { createEditor } from '@liyun-fe/editor'

const editor = createEditor({ capabilities: [] })
editor.dispose()
```

Optional capabilities are imported explicitly and supplied through the same `capabilities` array (for example `@liyun-fe/editor/table` or `@liyun-fe/editor/blank`). Viewer modes are available as `createViewer`, `createReadonly`, and `createInteractive`; they do not load editing commands.

## Development

```sh
npm ci
npm run verify
```

## Public path

- `@liyun-fe/editor`
- `@liyun-fe/editor/vue2`
- `@liyun-fe/editor/vue3`
- `@liyun-fe/editor/media`
- `@liyun-fe/editor/table`
- `@liyun-fe/editor/formula`
- `@liyun-fe/editor/fraction`
- `@liyun-fe/editor/attachments`
- `@liyun-fe/editor/blank`

The package is ESM-only, framework-neutral, and has no questionnaire business dependency in its root entry. Vue bindings and optional capabilities use explicit subpath exports. Vue 2 consumers import `createVue2Binding` (using `value`/`input`), while Vue 3 consumers import `createVue3Binding` (using `modelValue`/`update:modelValue`).

## Legal status

This package is licensed under MIT. See `LICENSE` for first-party terms and `NOTICE` for bundled third-party copyright and license notices.
