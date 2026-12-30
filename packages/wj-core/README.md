# @liyun-fe/wj-core

Framework-neutral questionnaire runtime with a single-choice vertical slice.

## Install

```sh
npm install @liyun-fe/wj-core
```

## Import

```js
import { createPaper } from '@liyun-fe/wj-core'

const paper = createPaper({
    pageList: [
        {
            pageId: 'page-1',
            questionList: [
                {
                    id: 'question-1',
                    type: 1,
                    optionList: [{ id: 'option-1', text: 'One' }],
                },
            ],
        },
    ],
})

paper.setAnswers({
    'question-1': { default: ['option-1'] },
})
const validation = paper.validate()
const snapshot = paper.createSnapshot()
paper.dispose()
```

All runtime APIs are synchronous and framework-neutral. HTML stem semantics are parsed without browser DOM APIs.

The same parser can be used without creating a Paper:

```js
import { parseStemModel } from '@liyun-fe/wj-core'

const stem = parseStemModel({ html: '<p>Presentation-only text</p>' })
```

## Development

```sh
npm ci
npm run verify
```

## Public path

- `@liyun-fe/wj-core`

The package exposes the runtime factory, frozen question type values, Schema tree tools, and Stem/Blank parsing and relation tools from this path only.

## Legal status

This package is licensed under MIT. See `LICENSE` for first-party terms and `NOTICE` for bundled third-party copyright and license notices.
