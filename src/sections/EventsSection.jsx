import { fmtTime, money } from '../lib/format'
import EmptyState from '../components/EmptyState'

export default function EventsSection({ entity, onChanged }) {
  const all = entity.events || []
  const events = all.filter((e) => e.is_active !== false)
  if (!events.length) {
    return (
      <EmptyState
        label="Events"
        noun="event"
        table="entity_events"
        hiddenCount={all.length}
        reason={all.length ? 'They are switched off, so the Events block is missing from your public page. Turn one back on to show it.' : 'The Events block is missing from your public page until you add one.'}
        onChanged={onChanged}
      />
    )
  }
  const sorted = [...events].sort((a, b) => (a.event_date || '').localeCompare(b.event_date || ''))

  return (
    <section className="panel">
      <h2>Events</h2>
      {sorted.map((e) => (
        <div key={e.id} className="list-row">
          <strong>
            {e.event_name}
            {e.artist_name ? ` — ${e.artist_name}` : ''}
          </strong>
          <span>
            {e.event_date} {e.start_time ? `· ${fmtTime(e.start_time)}` : ''}
            {e.cover_charge ? ` · ${money(e.cover_charge)} cover` : ''}
          </span>
          {e.description && <p>{e.description}</p>}
        </div>
      ))}
    </section>
  )
}
