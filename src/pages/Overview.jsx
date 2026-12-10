import { useEffect, useMemo, useState } from 'react'
import { formatCount } from '../lib/visitors'
import { fetchVisitorSummary } from '../lib/visitorsApi'
import { computeOverview } from '../lib/overview'
import { api } from '../lib/apiClient'
import endpoints from '../lib/endpoints'

// Home screen. Built only from what the dashboard already loaded; no calls.
export default function Overview({ entity: listing, businessName, merged, sections, layoutState, tablesError, onOpen }) {
  // The public listing 404s while a business is hidden (every new sign-up), so the checklist reads the owner's own
  // profile row instead; the public listing only fills gaps.
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    let live = true
    api.get(endpoints.business.profile()).then((d) => { if (live) setProfile(d?.profile || null) }).catch(() => {})
    return () => { live = false }
  }, [])
  const entity = useMemo(() => (profile || listing ? { ...listing, ...profile } : null), [listing, profile])
  const layout = layoutState?.status === 'ready' ? layoutState.layout : null
  const data = useMemo(
    () => computeOverview({ entity, merged, sections, layout }),
    [entity, merged, sections, layout],
  )
  // Best effort: the tile degrades to a plain link if stats are missing or the route is not deployed.
  const [visits, setVisits] = useState({ status: 'loading', total: null })
  useEffect(() => {
    const controller = new AbortController()
    fetchVisitorSummary(30, { signal: controller.signal })
      .then((d) => setVisits({ status: 'ready', total: d.views.total }))
      .catch(() => { if (!controller.signal.aborted) setVisits({ status: 'unavailable', total: null }) })
    return () => controller.abort()
  }, [])
  const visitsText = visits.status === 'loading' ? '…' : formatCount(visits.total)
  const name = entity?.name || businessName || 'your business'

  return (
    <section className="panel overview">
      <h2>Welcome, {name}</h2>
      {tablesError && (
        <p className="auth-error" role="alert">Some data could not be loaded, so the numbers below may be low.</p>
      )}

      <div className="overview-stats">
        <div className="overview-stat">
          <div
            className="overview-meter"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={data.percent}
            aria-label="Profile completeness"
          >
            <div className="overview-meter-fill" style={{ width: `${data.percent}%` }} />
          </div>
          <strong>{data.percent}% complete</strong>
          <small>{data.checks.filter((c) => c.done).length} of {data.checks.length} things done</small>
        </div>
        <div className="overview-stat">
          <strong>{data.sectionsWithData}</strong>
          <small>sections with content</small>
        </div>
        <div className="overview-stat">
          {data.modules ? (
            <>
              <strong>{data.modules.enabled} of {data.modules.total}</strong>
              <small>page modules on ({data.modules.configured} set up)</small>
            </>
          ) : (
            <>
              <strong>{layoutState?.status === 'loading' ? '…' : '—'}</strong>
              <small>{layoutState?.status === 'unavailable' ? 'page layout not enabled yet' : 'page modules'}</small>
            </>
          )}
        </div>
        <button type="button" className="visitors-tile-link" onClick={() => onOpen('visitors')}>
          <strong>{visitsText ?? '—'}</strong>
          <small>
            {visits.status === 'unavailable' ? 'Visitors: not available yet' : visitsText === null ? 'Visitors this month: not available yet' : 'Visitors this month'}
          </small>
        </button>
      </div>

      <h3>Next steps</h3>
      {data.hints.length === 0 ? (
        <p className="claim-empty">Everything we check is filled in. Nice work.</p>
      ) : (
        <ul className="overview-hints">
          {data.hints.slice(0, 6).map((h) => (
            <li key={h.id}>
              <span>{h.hint}</span>
              <button type="button" onClick={() => onOpen(h.target)}>{h.target === 'profile' ? 'Open Profile' : h.target === 'page' ? 'Open Page' : 'Open'}</button>
            </li>
          ))}
        </ul>
      )}

      <div className="section-tools">
        <button type="button" onClick={() => onOpen('page')}>Arrange your page</button>
        <button type="button" onClick={() => onOpen('setup')}>Setup guide</button>
      </div>
    </section>
  )
}
