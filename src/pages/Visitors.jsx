import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/AuthContext'
import {
  DAY_OPTIONS,
  DEFAULT_DAYS,
  chartGeometry,
  formatCount,
  formatDuration,
  formatRating,
} from '../lib/visitors'
import { fetchVisitorSummary } from '../lib/visitorsApi'

const NA = 'Not available yet'

function Tile({ label, value, note }) {
  const missing = value === null || value === undefined
  return (
    <div className="visitors-tile" role="group" aria-label={label}>
      <strong className={missing ? 'visitors-na' : undefined}>{missing ? '—' : value}</strong>
      <small>{label}</small>
      {(missing || note) && <small className="visitors-note">{missing ? NA : note}</small>}
    </div>
  )
}

function ViewsChart({ points, days }) {
  const geo = chartGeometry(points)
  if (!geo) return <p className="claim-empty">Daily views: {NA.toLowerCase()}.</p>
  const total = points.reduce((n, p) => n + p.value, 0)
  const label = `Views per day, last ${days} days: ${formatCount(total)} in total, busiest day ${formatCount(geo.max)}.`
  const first = points[0].date
  const last = points[points.length - 1].date
  return (
    <figure className="visitors-chart">
      <svg viewBox={`0 0 ${geo.width} ${geo.height}`} role="img" aria-label={label} preserveAspectRatio="none">
        <line className="visitors-axis" x1="0" x2={geo.width} y1={geo.height - 6} y2={geo.height - 6} />
        {points.length <= 31 ? (
          geo.bars.map((b) => (
            <rect key={b.date} className="visitors-bar" x={b.x} y={b.y} width={b.w} height={b.h} rx="1.5">
              <title>{`${b.date}: ${formatCount(b.value)} views`}</title>
            </rect>
          ))
        ) : (
          <path className="visitors-line" d={geo.line} fill="none" />
        )}
      </svg>
      <figcaption>
        <span>{first}</span>
        <span>peak {formatCount(geo.max)}</span>
        <span>{last}</span>
      </figcaption>
    </figure>
  )
}

export default function Visitors() {
  const { gcrSlug } = useAuth()
  const [days, setDays] = useState(DEFAULT_DAYS)
  const [state, setState] = useState({ status: 'loading', data: null, error: '' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState((s) => ({ ...s, status: 'loading', error: '' }))
    fetchVisitorSummary(days, { signal: controller.signal })
      .then((data) => setState({ status: 'ready', data, error: '' }))
      .catch((err) => {
        if (controller.signal.aborted) return
        setState({
          status: err?.isMissingEndpoint ? 'unavailable' : 'error',
          data: null,
          error: err?.message || 'Something went wrong.',
        })
      })
    return () => controller.abort()
  }, [days, gcrSlug, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const { status, data } = state

  return (
    <section className="panel visitors" aria-labelledby="visitors-title" aria-busy={status === 'loading'}>
      <h2 id="visitors-title">Visitors</h2>
      <div className="visitors-range" role="group" aria-label="Time range">
        {DAY_OPTIONS.map((d) => (
          <button
            key={d}
            type="button"
            className={d === days ? 'active' : ''}
            aria-pressed={d === days}
            onClick={() => setDays(d)}
          >
            {d} days
          </button>
        ))}
      </div>

      {status === 'loading' && !data && <p className="claim-empty" role="status">Loading visitor stats…</p>}

      {status === 'unavailable' && (
        <div className="visitors-state" role="status">
          <strong>Visitor stats are not available yet</strong>
          <p className="claim-empty">We are still switching this on. Check back soon.</p>
        </div>
      )}

      {status === 'error' && (
        <div className="visitors-state" role="alert">
          <strong>Could not load visitor stats</strong>
          <p className="auth-error" role="alert">{state.error}</p>
          <button type="button" className="secondary" onClick={retry}>Try again</button>
        </div>
      )}

      {status === 'ready' && data && !data.hasData && (
        <div className="visitors-state" role="status">
          <strong>No visits yet in the last {days} days</strong>
          <p className="claim-empty">When guests view, save or contact your listing, it shows up here.</p>
        </div>
      )}

      {status === 'ready' && data && data.hasData && (
        <>
          <div className="visitors-tiles">
            <Tile label="Page views" value={formatCount(data.views.total)} />
            <Tile label="Unique visitors" value={formatCount(data.views.unique)} />
            <Tile label="Avg time on page" value={formatDuration(data.views.dwell)} />
            <Tile label="Clicks" value={formatCount(data.clicks.total)} />
            <Tile label="Saves" value={formatCount(data.saves)} />
            <Tile label="Reservation requests" value={formatCount(data.reservations)} />
            <Tile
              label="Swipes right"
              value={formatCount(data.swipes.likes)}
              note={[
                data.swipes.supers !== null ? `${formatCount(data.swipes.supers)} super` : null,
                data.swipes.nopes !== null ? `${formatCount(data.swipes.nopes)} passed` : null,
              ].filter(Boolean).join(' · ') || undefined}
            />
            <Tile
              label="Reviews"
              value={formatCount(data.reviews.count)}
              note={formatRating(data.reviews.avg) ? `${formatRating(data.reviews.avg)} average` : undefined}
            />
          </div>

          <h3>Views by day</h3>
          <ViewsChart points={data.views.byDay} days={days} />

          <h3>Clicks by type</h3>
          {data.clicks.rows.length === 0 ? (
            <p className="claim-empty">Click breakdown: {NA.toLowerCase()}.</p>
          ) : (
            <ul className="visitors-bars" aria-label="Clicks by type">
              {data.clicks.rows.map((r) => (
                <li key={r.type}>
                  <span className="visitors-bar-label">{r.label}</span>
                  <span className="visitors-bar-track" aria-hidden="true">
                    <span style={{ width: `${Math.max(2, Math.round(r.ratio * 100))}%` }} />
                  </span>
                  <strong>{formatCount(r.count)}</strong>
                </li>
              ))}
            </ul>
          )}

          <h3>Top pages</h3>
          {data.topPages.length === 0 ? (
            <p className="claim-empty">Top pages: {NA.toLowerCase()}.</p>
          ) : (
            <ol className="visitors-pages" aria-label="Top pages">
              {data.topPages.slice(0, 10).map((p) => (
                <li key={p.path}>
                  <span className="visitors-path" title={p.path}>{p.path}</span>
                  <strong>{formatCount(p.views)}</strong>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
