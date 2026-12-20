import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = 'http://127.0.0.1:5173'
const chrome = process.env.SYNORA_CHROMIUM_EXECUTABLE
  ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const pages = ['Workspace', 'Memory', 'Agents', 'Tasks', 'Handoffs', 'Review', 'Activity', 'Settings']
const sizes = [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1024, height: 700 }]
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const context = await browser.newContext({ viewport: sizes[0], reducedMotion: 'reduce' })
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send('Network.enable')

const errors = []
const requests = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
page.on('response', (response) => {
  const url = new URL(response.url())
  if (url.pathname.startsWith('/api/')) requests.push({ path: url.pathname, status: response.status() })
})

const summary = { atUtc: new Date().toISOString(), browser: 'Google Chrome via Playwright and CDP', sizes, pages: [], requests: [], errors: [] }
try {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByRole('status').filter({ hasText: 'Synora API connected' }).waitFor()
  const status = await page.evaluate(async () => (await fetch('/api/ui/status')).json())
  assert.equal(status.provider.state, 'ready')
  assert.equal(status.provider.space, 'synora')
  assert.equal(status.repo.branch, 'main')
  for (const id of ['codex', 'opencode', 'antigravity']) {
    assert.equal(status.agents.find((agent) => agent.id === id)?.status, 'unverified')
  }
  await page.getByRole('button', { name: 'Live Snapshot' }).click()
  assert.match(await page.locator('main').innerText(), /Live Snapshot \(ready\)/)
  await page.locator('nav[aria-label="Primary"] button[data-page="agents"]').click()
  assert.match(await page.locator('main').innerText(), /7 Unverified \/ Planned/)
  await page.locator('nav[aria-label="Primary"] button[data-page="settings"]').click()
  assert.match(await page.locator('main').innerText(), /Connections & Credential Hygiene/)

  for (const size of sizes) {
    await page.setViewportSize(size)
    for (const theme of ['light', 'dark']) {
      await page.getByRole('button', { name: 'Toggle light and dark theme' }).evaluate((el, desired) => {
        if (document.documentElement.getAttribute('data-theme') !== desired) el.click()
      }, theme)
      for (const name of pages) {
        await page.locator(`nav[aria-label="Primary"] button[data-page="${name.toLowerCase()}"]`).click()
        await page.locator(`main section[aria-label]`).waitFor()
        const result = await page.evaluate(() => ({
          section: document.querySelector('main section[aria-label]')?.getAttribute('aria-label'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          theme: document.documentElement.getAttribute('data-theme'),
          motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        }))
        assert.ok(result.section, `${name} section missing`)
        assert.equal(result.overflow, false, `${name} overflows at ${size.width} ${theme}`)
        assert.equal(result.theme, theme)
        assert.equal(result.motion, true)
        summary.pages.push({ page: name, width: size.width, height: size.height, theme, section: result.section })
      }
    }
  }

  await page.locator('nav[aria-label="Primary"] button[data-page="memory"]').click()
  await page.waitForResponse((r) => r.url().includes('/api/ui/memories') && r.status() === 200)
  const memoryText = await page.locator('main').innerText()
  assert.match(memoryText, /Geniffy|Memory/i)
  const live = await page.evaluate(async () => {
    const get = async (path) => {
      const r = await fetch(path)
      return { status: r.status, body: await r.json() }
    }
    const list = await get('/api/ui/memories?limit=25')
    const search = await get('/api/ui/memories?q=retry%20delay&limit=25')
    const old = await get('/api/ui/memories/41895')
    const source = await get('/api/ui/sources/f91d6c863b4947b3a7c31eefd8e14beb')
    const review = await get('/api/ui/review')
    const activity = await get('/api/ui/activity?after=0')
    const evidence = await get('/api/ui/evidence')
    return {
      list: { status: list.status, total: list.body.total, count: list.body.memories?.length, requestId: Boolean(list.body.requestId) },
      search: { status: search.status, total: search.body.total, count: search.body.memories?.length, requestId: Boolean(search.body.requestId) },
      correction: { status: old.status, memoryStatus: old.body.memory?.status, historyCount: old.body.history?.length },
      source: { status: source.status, parsedKind: source.body.parsedKind, sourceStatus: source.body.status, hasText: Boolean(source.body.text), requestId: Boolean(source.body.requestId) },
      review: { status: review.status, reviewFirst: review.body.reviewFirst, waiting: review.body.waiting, findings: review.body.findings?.length },
      activity: { status: activity.status, events: activity.body.events?.length, latestState: activity.body.events?.at(-1)?.state },
      benchmark: { status: evidence.status, off: evidence.body.phase02?.off?.wallSeconds, on: evidence.body.phase02?.on?.wallSeconds },
    }
  })
  assert.equal(live.list.status, 200)
  assert.ok(live.list.total > 0 && live.list.requestId)
  assert.equal(live.search.status, 200)
  assert.ok(live.search.count > 0 && live.search.requestId)
  assert.equal(live.correction.memoryStatus, 'struck')
  assert.ok(live.correction.historyCount > 0)
  assert.equal(live.source.parsedKind, 'handoff')
  assert.ok(live.source.hasText && live.source.requestId)
  assert.equal(live.review.reviewFirst, false)
  assert.equal(live.review.findings, 0)
  assert.ok(live.activity.events > 0)
  assert.equal(live.activity.latestState, 'pending')
  assert.equal(live.benchmark.off, 13.39)
  assert.equal(live.benchmark.on, 20.12)
  summary.live = live

  await page.locator('#memQueryInput').fill('nullish')
  const searchResponse = page.waitForResponse((r) => r.url().includes('/api/ui/memories?q=nullish'))
  await page.getByRole('button', { name: 'Search Live' }).click()
  assert.equal((await searchResponse).status(), 200)
  const briefingResponse = page.waitForResponse((r) => r.url().endsWith('/api/ui/briefing'))
  await page.getByRole('button', { name: 'Run Live Briefing' }).click()
  assert.equal((await briefingResponse).status(), 200)
  await page.getByRole('button', { name: 'Play Cue Retrieval' }).click()

  await page.locator('nav[aria-label="Primary"] button[data-page="tasks"]').click()
  await page.locator('#tkCueInput').fill('Check previous failed retry delay approaches')
  const taskBriefing = page.waitForResponse((r) => r.url().endsWith('/api/ui/briefing'))
  await page.getByRole('button', { name: 'Run Live Briefing' }).click()
  assert.equal((await taskBriefing).status(), 200)
  assert.match(await page.locator('main').innerText(), /Live Verified|Live briefing/i)

  await page.locator('nav[aria-label="Primary"] button[data-page="handoffs"]').click()
  assert.match(await page.locator('main').innerText(), /pending/i)
  await page.locator('nav[aria-label="Primary"] button[data-page="review"]').click()
  await page.waitForResponse((r) => r.url().includes('/api/ui/review') && r.status() === 200)
  await page.locator('nav[aria-label="Primary"] button[data-page="activity"]').click()
  assert.match(await page.locator('main').innerText(), /13\.39|20\.12/)

  await page.locator('nav[aria-label="Primary"] button[data-page="settings"]').click()
  const motion = page.locator('button.p58-toggle')
  assert.equal(await motion.getAttribute('aria-pressed'), 'true')
  await motion.click()
  assert.equal(await motion.getAttribute('aria-pressed'), 'false')
  await motion.click()
  assert.equal(await motion.getAttribute('aria-pressed'), 'true')
  await page.route(/\/api\/ui\/memories(?:\?|$)/, (route) => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'unavailable', retryable: true }),
  }))
  await page.locator('nav[aria-label="Primary"] button[data-page="memory"]').click()
  await page.getByRole('button', { name: 'Search Live' }).click()
  await page.getByText(/Showing curated Synora snapshot records below/i).first().waitFor()
  await page.unroute(/\/api\/ui\/memories(?:\?|$)/)
  assert.ok(errors.every((message) => message.includes('503')))
  errors.length = 0
  summary.errorState = 'Memory search displayed a 503 provider notice with recorded fallback'

  await page.keyboard.press('ControlOrMeta+k')
  assert.equal(await page.getByRole('dialog', { name: 'Search Synora' }).isVisible(), true)
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('dialog', { name: 'Search Synora' }).count(), 0)

  const apiPaths = [...new Set(requests.filter((r) => r.status === 200).map((r) => r.path))].sort()
  for (const required of ['/api/health', '/api/ui/status', '/api/ui/evidence', '/api/ui/activity', '/api/ui/memories', '/api/ui/review']) {
    assert.ok(apiPaths.includes(required), `Missing live request ${required}`)
  }
  assert.deepEqual(errors, [])
  summary.requests = apiPaths
  summary.errors = errors
  summary.matrixCases = summary.pages.length
  summary.providerState = status.provider.state
  summary.repoHead = status.repo.headSha
  console.log(JSON.stringify({ result: 'pass', ...summary }))
} catch (error) {
  summary.requests = requests
  summary.errors = errors
  console.error(JSON.stringify({ result: 'fail', message: error.message, ...summary }))
  process.exitCode = 1
} finally {
  await mkdir('test-results', { recursive: true })
  await writeFile('test-results/phase05-browser.json', JSON.stringify(summary, null, 2) + '\n')
  await browser.close()
}
