import { execFile } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const run = promisify(execFile)
const npmCli = process.env.npm_execpath
if (!npmCli)
    throw new Error('npm_execpath is required; run this test through npm')
const commandTimeoutMs = 30_000

const matrix = [
    {
        id: 'vue26-webpack4',
        vue: '2.6.14',
        webpack: '4.47.0',
        binding: '@tiptap/vue-2',
    },
    {
        id: 'vue27-webpack4',
        vue: '2.7.16',
        webpack: '4.47.0',
        binding: '@tiptap/vue-2',
    },
    {
        id: 'vue3-webpack5',
        vue: '3.5.22',
        webpack: '5.101.3',
        binding: '@tiptap/vue-3',
    },
] as const
type NpmNode = { version?: string; dependencies?: Record<string, NpmNode> }

async function fixturePath(id: string) {
    return new URL(`../../poc/${id}/`, import.meta.url)
}

describe('Tiptap consumer compatibility RED contract', () => {
    it('declares the frozen Tiptap line for every consumer toolchain', async () => {
        for (const entry of matrix) {
            const fixture = await fixturePath(entry.id)
            const manifest = JSON.parse(
                await readFile(new URL('package.json', fixture), 'utf8'),
            ) as {
                dependencies?: Record<string, string>
                devDependencies?: Record<string, string>
            }

            expect(manifest.dependencies?.['@tiptap/core']).toBe('2.27.3')
            expect(manifest.dependencies?.['@tiptap/pm']).toBe('2.27.3')
            expect(manifest.dependencies?.[entry.binding]).toBe('2.27.3')
            expect(manifest.dependencies?.vue).toBe(entry.vue)
            expect(manifest.devDependencies?.webpack).toBe(entry.webpack)
        }
    })

    it('installs, builds, mounts, and resolves one ProseMirror runtime per fixture', async () => {
        await Promise.all(
            matrix.map(async (entry) => {
                const fixture = await fixturePath(entry.id)
                await access(new URL('package.json', fixture))
                const cwd = fileURLToPath(fixture)
                const runOptions = { cwd, timeout: commandTimeoutMs }

                await run(
                    process.execPath,
                    [
                        npmCli,
                        'ci',
                        '--ignore-scripts',
                        '--no-audit',
                        '--no-fund',
                    ],
                    runOptions,
                )
                await run(process.execPath, [npmCli, 'run', 'build'], {
                    ...runOptions,
                    env: {
                        ...process.env,
                        NODE_OPTIONS: '--openssl-legacy-provider',
                    },
                })
                await run(
                    process.execPath,
                    [npmCli, 'run', 'smoke'],
                    runOptions,
                )

                const tree = JSON.parse(
                    (
                        await run(
                            process.execPath,
                            [
                                npmCli,
                                'ls',
                                '--all',
                                '--json',
                                'prosemirror-model',
                            ],
                            runOptions,
                        )
                    ).stdout,
                ) as {
                    problems?: string[]
                    dependencies?: Record<string, NpmNode>
                }
                expect(tree.problems ?? []).toEqual([])
                const modelVersions: string[] = []
                const collectModels = (
                    dependencies: Record<string, NpmNode> = {},
                ) => {
                    for (const [name, dependency] of Object.entries(
                        dependencies,
                    )) {
                        if (name === 'prosemirror-model' && dependency.version)
                            modelVersions.push(dependency.version)
                        collectModels(dependency.dependencies)
                    }
                }
                collectModels(tree.dependencies)
                expect(new Set(modelVersions)).toEqual(new Set(['1.25.11']))
                expect(
                    await readFile(new URL('dist/bundle.js', fixture), 'utf8'),
                ).toMatch(/Hello from Tiptap/u)
            }),
        )
    }, 120_000)
})
