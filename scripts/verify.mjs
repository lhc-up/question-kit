import { spawn } from 'node:child_process'

const npmCli = process.env.npm_execpath
const stages = [
  'check:foundation',
  'lint',
  'format:check',
  'typecheck',
  'test',
  'build',
  'check:build',
  'package:smoke',
  'check:package',
  'check:quality',
  'check:dependencies',
  'check:api',
  'check:yalc',
]

if (!npmCli) {
  throw new Error(
    'npm_execpath is required; run this command through npm run verify',
  )
}

for (const stage of stages) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [npmCli, 'run', stage], {
      stdio: 'inherit',
      shell: false,
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) {
        resolve()
        return
      }
      reject(
        new Error(
          `verify stage ${stage} failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
        ),
      )
    })
  })
}
