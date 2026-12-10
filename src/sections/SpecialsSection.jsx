import EmptyState from '../components/EmptyState'
// `days` arrives as an array, a JSON string ("[]", "[\"Mon\"]") or plain text.
function daysText(days) {
  let v = days
  if (typeof v === 'string') {
    const t = v.trim()
    if (t.startsWith('[')) { try { v = JSON.parse(t) } catch { return t } } else return t
  }
  return Array.isArray(v) ? v.filter(Boolean).join(', ') : ''
}

export default function SpecialsSection({ entity, onChanged }) {
  const all = entity.specials || []
  const specials = all.filter((s) => s.is_active !== false)
  if (!specials.length) {
    return (
      <EmptyState
        label="Specials"
        noun="special"
        table="entity_specials"
        hiddenCount={all.length}
        reason={all.length ? 'They are switched off, so the Specials block is missing from your public page.' : 'The Specials block is missing from your public page until you add one.'}
        onChanged={onChanged}
      />
    )
  }

  return (
    <section className="panel">
      <h2>Specials</h2>
      {specials.map((s) => (
        <div key={s.id} className="list-row">
          <strong>{s.special_name}</strong>
          {(s.discount_text || s.discount_value) && (
            <span>
              {s.discount_text ||
                `${s.discount_value}${s.discount_type === 'percent' ? '% off' : ' off'}`}
            </span>
          )}
          {daysText(s.days) && <span>{daysText(s.days)}</span>}
          {s.description && <p>{s.description}</p>}
        </div>
      ))}
    </section>
  )
}
