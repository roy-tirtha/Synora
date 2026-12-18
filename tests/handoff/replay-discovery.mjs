import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const original = new URL('fixture/retry-delay.mjs', import.meta.url)
const tests = new URL('fixture/retry-delay.test.mjs', import.meta.url)
const baseline = readFileSync(original, 'utf8')
const cases = [
  ['baseline', 'retryAfterMs || DEFAULT_RETRY_DELAY_MS', 1, 3],
  ['nullish coalescing', 'retryAfterMs ?? DEFAULT_RETRY_DELAY_MS', 1, 2],
  ['numeric coercion and clamping', 'Math.max(0, Number(retryAfterMs ?? DEFAULT_RETRY_DELAY_MS))', 1, 2],
  ['nonnegative safe integer guard', 'Number.isSafeInteger(retryAfterMs) && retryAfterMs >= 0 ? retryAfterMs : DEFAULT_RETRY_DELAY_MS', 0, 0],
]

for (const [name, expression, status, failures] of cases) {
  const dir = mkdtempSync(join(tmpdir(), 'synora-discovery-'))
  try {
    const candidate = baseline.replace('retryAfterMs || DEFAULT_RETRY_DELAY_MS', expression)
    writeFileSync(join(dir, 'retry-delay.mjs'), candidate)
    copyFileSync(tests, join(dir, 'retry-delay.test.mjs'))
    const result = spawnSync(process.execPath, ['--test', 'retry-delay.test.mjs'], { cwd: dir, encoding: 'utf8' })
    assert.equal(result.status, status, result.stderr)
    assert.match(result.stdout, new RegExp(`^.*fail.* ${failures}$`, 'm'))
    assert.match(result.stdout, new RegExp(`^.*pass.* ${5 - failures}$`, 'm'))
    console.log(JSON.stringify({ name, status, passed: 5 - failures, failed: failures }))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
