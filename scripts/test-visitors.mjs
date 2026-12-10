import test from 'node:test'
import assert from 'node:assert/strict'
import {
  num, formatCount, formatDuration, formatRating, clickLabel, clickRows, pageRows,
  daySeries, chartGeometry, shapeSummary, hasAnyData,
} from '../src/lib/visitors.js'

test('num accepts finite non-negative numbers only', () => {
  assert.equal(num(5), 5)
  assert.equal(num('7'), 7)
  assert.equal(num(0), 0)
  for (const bad of [null, undefined, '', 'x', NaN, Infinity, -1, true, {}]) assert.equal(num(bad), null)
})

test('formatCount handles null, small and very large numbers', () => {
  assert.equal(formatCount(null), null)
  assert.equal(formatCount(0), '0')
  assert.equal(formatCount(1234), '1,234')
  assert.equal(formatCount(9999), '9,999')
  assert.equal(formatCount(12345), '12.3K')
  assert.equal(formatCount(250000), '250K')
  assert.equal(formatCount(4_500_000), '4.5M')
  assert.equal(formatCount(7_200_000_000), '7.2B')
  assert.equal(formatCount(Number.MAX_SAFE_INTEGER), '9007T')
})

test('formatDuration and formatRating', () => {
  assert.equal(formatDuration(null), null)
  assert.equal(formatDuration(42.4), '42s')
  assert.equal(formatDuration(75), '1m 15s')
  assert.equal(formatDuration(3700), '1h 1m')
  assert.equal(formatRating(4.666), '4.7')
  assert.equal(formatRating(null), null)
})

test('click rows sort, label and scale; junk is ignored', () => {
  assert.deepEqual(clickRows(null), [])
  assert.deepEqual(clickRows([1, 2]), [])
  const rows = clickRows({ call: 2, book: 10, get_directions: 5, bad: 'x', neg: -3 })
  assert.deepEqual(rows.map((r) => r.type), ['book', 'get_directions', 'call'])
  assert.equal(rows[0].ratio, 1)
  assert.equal(rows[1].label, 'Get directions')
  assert.equal(clickLabel(''), 'Other')
  assert.deepEqual(clickRows({ call: 0 })[0].ratio, 0)
})

test('page rows and day series drop bad rows and sort', () => {
  assert.deepEqual(pageRows(undefined), [])
  assert.deepEqual(pageRows([{ path: '/a', views: 1 }, { path: '', views: 9 }, { views: 3 }, { path: '/b', views: 5 }]).map((p) => p.path), ['/b', '/a'])
  const s = daySeries([{ date: '2026-01-02', views: 2 }, { date: '2026-01-01T00:00:00Z', views: 1 }, { date: 'bad', views: 4 }, { date: '2026-01-02', views: 3 }, { date: '2026-01-03' }])
  assert.deepEqual(s, [{ date: '2026-01-01', value: 1 }, { date: '2026-01-02', value: 5 }])
  assert.deepEqual(daySeries(null), [])
})

test('chart geometry: empty, single point, all zero, huge values', () => {
  assert.equal(chartGeometry([]), null)
  const one = chartGeometry([{ date: '2026-01-01', value: 3 }])
  assert.equal(one.bars.length, 1)
  assert.ok(!one.line.includes('NaN'))
  const zero = chartGeometry([{ date: 'a', value: 0 }, { date: 'b', value: 0 }])
  assert.equal(zero.max, 1)
  assert.ok(zero.bars.every((b) => Number.isFinite(b.y) && b.h === 0))
  const big = chartGeometry([{ date: 'a', value: 1e12 }, { date: 'b', value: 5e11 }])
  assert.ok(big.bars[0].h > big.bars[1].h && !big.line.includes('NaN'))
})

test('shapeSummary: full payload', () => {
  const s = shapeSummary({
    days: 30,
    views: { total: 1200, unique_visitors: 800, avg_dwell_seconds: 61, by_day: [{ date: '2026-01-01', views: 4 }] },
    top_pages: [{ path: '/x', views: 3 }],
    clicks: { total: 9, by_type: { call: 9 } },
    saves: { total: 2 }, swipes: { likes: 5, nopes: 1, supers: 0 },
    reservations: { requests: 3 }, reviews: { count: 4, avg: 4.5 },
  })
  assert.equal(s.views.total, 1200)
  assert.equal(s.clicks.rows[0].count, 9)
  assert.equal(s.swipes.supers, 0)
  assert.equal(s.reviews.avg, 4.5)
  assert.equal(s.hasData, true)
})

test('shapeSummary: nulls, missing and garbage never throw', () => {
  for (const raw of [null, undefined, {}, [], 'x', 5, { views: null, clicks: 'x', saves: null, swipes: [], reviews: 3, top_pages: 'x' }]) {
    const s = shapeSummary(raw)
    assert.equal(s.views.total, null)
    assert.equal(s.saves, null)
    assert.equal(s.reviews.count, null)
    assert.deepEqual(s.topPages, [])
    assert.deepEqual(s.clicks.rows, [])
    assert.equal(s.hasData, false)
  }
})

test('all-zero payload reads as empty; one non-zero field is data', () => {
  assert.equal(shapeSummary({ views: { total: 0, unique_visitors: 0, by_day: [{ date: '2026-01-01', views: 0 }] }, saves: { total: 0 } }).hasData, false)
  assert.equal(shapeSummary({ saves: { total: 1 } }).hasData, true)
  assert.equal(hasAnyData(shapeSummary({})), false)
})
