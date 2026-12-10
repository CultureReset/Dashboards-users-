// Visitor stats: shape the payload of GET /api/business/analytics/summary.
//
// The API is owner-scoped by the session, so the only parameter is `days`; no
// business id is ever sent. Pure helpers only (no imports) so node can test
// them; the request lives in visitorsApi.js. Any field may be null or missing, so everything here
// returns null for "not available" and never throws on an odd payload.

export const DAY_OPTIONS = [7, 30, 90]
export const DEFAULT_DAYS = 30

/** A finite, non-negative number, or null. Numeric strings are accepted. */
export function num(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** 1234 -> "1,234"; 12345 -> "12.3K"; 4_500_000 -> "4.5M". null -> null. */
export function formatCount(value) {
  const n = num(value)
  if (n === null) return null
  if (n < 10000) return Math.round(n).toLocaleString('en-US')
  const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
  for (const [size, suffix] of units) {
    if (n >= size) {
      const scaled = n / size
      return `${scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10}${suffix}`
    }
  }
  return String(n)
}

/** 75 -> "1m 15s"; 3700 -> "1h 1m"; null -> null. */
export function formatDuration(value) {
  const n = num(value)
  if (n === null) return null
  const s = Math.round(n)
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`
}

/** 4.666 -> "4.7"; null -> null. */
export function formatRating(value) {
  const n = num(value)
  return n === null ? null : (Math.round(n * 10) / 10).toFixed(1)
}

const CLICK_LABELS = {
  book: 'Book',
  reserve: 'Reserve',
  order: 'Order',
  transportation: 'Transportation',
  call: 'Call',
  directions: 'Directions',
  website: 'Website',
  share: 'Share',
}

/** "get_directions" -> "Get directions" for types we have no label for. */
export function clickLabel(type) {
  const key = String(type ?? '').trim()
  if (!key) return 'Other'
  if (CLICK_LABELS[key]) return CLICK_LABELS[key]
  const text = key.replace(/[_-]+/g, ' ').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Click types, biggest first, with each one's share of the largest bar. */
export function clickRows(byType) {
  if (!byType || typeof byType !== 'object' || Array.isArray(byType)) return []
  const rows = Object.entries(byType)
    .map(([type, count]) => ({ type, label: clickLabel(type), count: num(count) }))
    .filter((r) => r.count !== null)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0)
  return rows.map((r) => ({ ...r, ratio: max > 0 ? r.count / max : 0 }))
}

/** Top pages, biggest first, junk rows dropped. */
export function pageRows(topPages) {
  if (!Array.isArray(topPages)) return []
  return topPages
    .map((p) => ({ path: typeof p?.path === 'string' && p.path ? p.path : null, views: num(p?.views) }))
    .filter((p) => p.path && p.views !== null)
    .sort((a, b) => b.views - a.views)
}

/** [{date, views}] -> clean, date-sorted points. Bad rows are dropped. */
export function daySeries(byDay, valueKey = 'views') {
  if (!Array.isArray(byDay)) return []
  const seen = new Map()
  for (const row of byDay) {
    const date = typeof row?.date === 'string' ? row.date.slice(0, 10) : ''
    const value = num(row?.[valueKey])
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && value !== null) seen.set(date, (seen.get(date) || 0) + value)
  }
  return [...seen.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, value]) => ({ date, value }))
}

/** Geometry for the SVG chart, in a width x height box. Empty -> null. */
export function chartGeometry(points, { width = 320, height = 140, pad = 6 } = {}) {
  if (!points.length) return null
  const max = Math.max(1, ...points.map((p) => p.value))
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  const step = points.length > 1 ? innerW / (points.length - 1) : 0
  const bar = innerW / points.length
  const bars = points.map((p, i) => {
    const h = (p.value / max) * innerH
    return { ...p, x: pad + i * bar, y: pad + innerH - h, w: Math.max(1, bar - 1), h }
  })
  const coords = points.map((p, i) => [
    points.length > 1 ? pad + i * step : width / 2,
    pad + innerH - (p.value / max) * innerH,
  ])
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return { max, bars, line, width, height }
}

/** Normalise the API payload; every missing piece becomes null / []. */
export function shapeSummary(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const views = r.views && typeof r.views === 'object' ? r.views : {}
  const clicks = r.clicks && typeof r.clicks === 'object' ? r.clicks : {}
  const swipes = r.swipes && typeof r.swipes === 'object' ? r.swipes : {}
  const reviews = r.reviews && typeof r.reviews === 'object' ? r.reviews : {}
  const shaped = {
    days: num(r.days),
    views: {
      total: num(views.total),
      unique: num(views.unique_visitors),
      dwell: num(views.avg_dwell_seconds),
      byDay: daySeries(views.by_day),
    },
    topPages: pageRows(r.top_pages),
    clicks: { total: num(clicks.total), rows: clickRows(clicks.by_type) },
    saves: num(r.saves?.total),
    swipes: { likes: num(swipes.likes), nopes: num(swipes.nopes), supers: num(swipes.supers) },
    reservations: num(r.reservations?.requests),
    reviews: { count: num(reviews.count), avg: num(reviews.avg) },
  }
  shaped.hasData = hasAnyData(shaped)
  return shaped
}

/** True when at least one number is non-zero, so an all-zero week reads as empty. */
export function hasAnyData(s) {
  const nums = [
    s.views.total, s.views.unique, s.clicks.total, s.saves, s.reservations, s.reviews.count,
    s.swipes.likes, s.swipes.nopes, s.swipes.supers,
  ]
  return nums.some((n) => n !== null && n > 0) || s.views.byDay.some((p) => p.value > 0)
}
