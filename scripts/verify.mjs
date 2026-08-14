import { spawn } from 'node:child_process'

const npmCli = process.env.npm_execpath
const stages = Object.freeze([
  'check:foundation',
  'lint',
  'format:check',
  'typecheck',
  'test',
  'build',
  'check:build',
  'pack',
  'check:package',
  'check:quality',
  'check:dependencies',
  'check:api',
  'check:yalc',
  'package:smoke',
  'fixtures:consumers',
])

if (!npmCli) {
  throw new Error(
    'npm_execpath is required; run this command through npm run verify',
  )
}

for (const stage of stages) {
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [npmCli, 'run', stage], {
      stdio: 'inherit',
      shell: false,
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      resolve({ code, signal })
    })
  })
  if (result.code !== 0) {
    console.error(
      `verify stage ${stage} failed with code ${result.code ?? 'null'} and signal ${result.signal ?? 'none'}`,
    )
    process.exitCode = result.code ?? 1
    break
  }
}
