import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { HEALTH_PATH, isHealthResponse } from '@synora/contracts'

const origin = process.env.SYNORA_WEB_ORIGIN ?? 'http://127.0.0.1:5173'
const executablePath = process.env.SYNORA_CHROMIUM_EXECUTABLE
const browser = await chromium.launch(executablePath ? { executablePath } : {})

try {
  const page = await browser.newPage()
  const healthResponse = page.waitForResponse((response) => (
    response.url() === new URL(HEALTH_PATH, origin).href
  ), { timeout: 10_000 })

  const [response, document] = await Promise.all([
    healthResponse,
    page.goto(origin, { timeout: 10_000 }),
  ])
  assert.equal(document?.status(), 200)
  assert.equal(response.status(), 200)
  assert.ok(isHealthResponse(await response.json()), 'Expected a valid live API response')
  const status = page.getByRole('status').filter({ hasText: 'Synora API connected.' })
  await status.waitFor({ timeout: 10_000 })
  console.log('PASS Browser → Vite proxy → live Synora API')
} finally {
  await browser.close()
}
