// Owner dashboard: Visitors page, driven against a stub API (page.route).
//
// Renders with data, 7/30/90 selector sends only ?days=, no slug/business id,
// Overview tile links in, null fields read "not available yet", empty state,
// 404 state, 500 error + retry, no console errors, no horizontal overflow at 390px.
//
// Run:   npm run build && npx vite preview --port 4303 &
//        node scripts/browser-checks/visitors.cjs
// Env:   PW_CHROMIUM (optional browser path), BASE_URL (default http://localhost:4303),
//        OUT_DIR (screenshots, default the OS temp dir).

const BASE = process.env.BASE_URL || 'http://localhost:4303'
const LAUNCH = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}
const { chromium } = require('playwright')
const S = (process.env.OUT_DIR || require('os').tmpdir()) + '/'
const J = (o, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(o) })

const byDay = (n) => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), views: (i * 7) % 23 + 1 }))
const FULL = (days) => ({
  days,
  views: { total: 1234567, unique_visitors: 890, avg_dwell_seconds: 75, by_day: byDay(days) },
  top_pages: [{ path: '/e/sunset-condo', views: 400 }, { path: '/e/sunset-condo/menu-with-a-very-long-path-segment-that-must-not-overflow-the-phone', views: 90 }],
  clicks: { total: 30, by_type: { book: 12, call: 9, directions: 6, website: 3 } },
  saves: { total: 14 }, swipes: { likes: 8, nopes: 3, supers: 1 },
  reservations: { requests: 5 }, reviews: { count: 4, avg: 4.5 },
})
const PARTIAL = { days: 30, views: { total: 10, unique_visitors: null, by_day: null }, clicks: null, saves: null, top_pages: null }
const EMPTY = { days: 30, views: { total: 0, unique_visitors: 0, avg_dwell_seconds: null, by_day: [] }, clicks: { total: 0, by_type: {} }, saves: { total: 0 }, swipes: { likes: 0, nopes: 0, supers: 0 }, reservations: { requests: 0 }, reviews: { count: 0, avg: null } }

;(async () => {
  const br = await chromium.launch(LAUNCH)
  let fails = 0
  const ok = (n, c, d) => { if (!c) fails++; console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : ' ' + JSON.stringify(d))) }

  for (const [vn, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
    for (const mode of ['data', 'partial', 'empty', 'missing', 'error']) {
      const ctx = await br.newContext({ viewport: vp })
      await ctx.addInitScript(() => localStorage.setItem('gcr_business_session_v1', JSON.stringify({ access_token: 't', refresh_token: 'r', user: { id: 'u1', email: 'o@t.dev' }, expires_at: Math.floor(Date.now() / 1000) + 86400 })))
      const calls = []
      let fail500 = mode === 'error'
      await ctx.route(/\/api\//, async (r) => {
        const u = new URL(r.request().url()), p = u.pathname
        if (p.endsWith('/business/me')) return r.fulfill(J({ slug: 's', name: 'Sunset Condo', hasAccess: true }))
        if (p.endsWith('/analytics/summary')) {
          calls.push({ query: u.search, body: r.request().postData(), method: r.request().method() })
          const days = Number(u.searchParams.get('days'))
          if (mode === 'missing') return r.fulfill(J({ error: 'not found' }, 404))
          if (mode === 'error') { if (fail500) return r.fulfill(J({ error: 'boom' }, 500)); return r.fulfill(J(FULL(days))) }
          return r.fulfill(J(mode === 'data' ? FULL(days) : mode === 'partial' ? PARTIAL : EMPTY))
        }
        return r.fulfill(J({}))
      })
      const p = await ctx.newPage()
      const errs = []
      p.on('pageerror', (e) => errs.push(e.message))
      p.on('console', (m) => { if (m.type() === 'error' && !/status of (404|500)/.test(m.text())) errs.push(m.text()) })
      await p.goto(BASE + '/')
      await p.waitForTimeout(1200)
      const tag = `${vn}/${mode}`

      if (mode === 'data') {
        ok(tag + ': Overview shows a Visitors tile', await p.getByRole('button', { name: /Visitors this month/ }).count() === 1, await p.locator('.overview').innerText())
        await p.getByRole('button', { name: /Visitors this month/ }).click()
      } else {
        await p.getByRole('button', { name: 'Visitors' }).first().click()
      }
      await p.waitForTimeout(800)
      const text = await p.locator('.visitors').innerText()

      if (mode === 'data') {
        ok(tag + ': tile on Overview opens the page', /Visitors/.test(text))
        ok(tag + ': big number is compacted', /1\.2M/.test(text), text)
        ok(tag + ': tiles render', ['Page views', 'Unique visitors', 'Avg time on page', 'Clicks', 'Saves', 'Reservation requests', 'Reviews'].every((l) => text.includes(l)), text)
        ok(tag + ': chart is an accessible image', await p.locator('svg[role="img"][aria-label^="Views per day"]').count() === 1)
        ok(tag + ': clicks by type + top pages listed', /Book/.test(text) && /Directions/.test(text) && /\/e\/sunset-condo/.test(text), text)
        await p.getByRole('button', { name: '7 days' }).click(); await p.waitForTimeout(500)
        await p.getByRole('button', { name: '90 days' }).click(); await p.waitForTimeout(500)
        ok(tag + ': selector sends only ?days=', calls.some((c) => c.query === '?days=7') && calls.some((c) => c.query === '?days=90') && calls.every((c) => /^\?days=\d+$/.test(c.query) && c.method === 'GET' && !c.body), calls)
        ok(tag + ': 90 days uses the line chart', await p.locator('.visitors-line').count() === 1)
        ok(tag + ': 90 days button pressed', (await p.getByRole('button', { name: '90 days' }).getAttribute('aria-pressed')) === 'true')
        await p.locator('.visitors').screenshot({ path: S + `shot-visitors-${vn}.png` })
      }
      if (mode === 'partial') ok(tag + ': null fields say not available yet, page intact', /Not available yet/.test(text) && /Page views/.test(text), text)
      if (mode === 'empty') ok(tag + ': empty state', /No visits yet/.test(text), text)
      if (mode === 'missing') ok(tag + ': 404 shows friendly state', /Visitor stats are not available yet/.test(text) && !/Endpoint not found/.test(text), text)
      if (mode === 'error') {
        ok(tag + ': 500 shows error with retry', /Could not load visitor stats/.test(text) && await p.getByRole('button', { name: 'Try again' }).count() === 1, text)
        fail500 = false
        await p.getByRole('button', { name: 'Try again' }).click(); await p.waitForTimeout(600)
        ok(tag + ': retry recovers', /Page views/.test(await p.locator('.visitors').innerText()))
      }
      ok(tag + ': no horizontal overflow', (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 2)
      ok(tag + ': no console/page errors', errs.length === 0, errs)
      await ctx.close()
    }
  }
  await br.close()
  console.log(fails ? fails + ' failed' : 'all visitors checks passed')
  process.exit(fails ? 1 : 0)
})()
