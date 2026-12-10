import { useMemo } from 'react'
import { computeOverview } from '../lib/overview'

// Home screen. Built only from what the dashboard already loaded; no calls.
export default function Overview({ entity, businessName, merged, sections, layoutState, tablesError, onOpen }) {
  const layout = layoutState?.status === 'ready' ? layoutState.layout : null
  const data = useMemo(
    () => computeOverview({ entity, merged, sections, layout }),
    [entity, merged, sections, layout],
  )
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
