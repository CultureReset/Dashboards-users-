import { useMemo, useState } from 'react'
import { dayName, fmtTime } from '../lib/format'
import { createRow, updateRow } from '../lib/writeEntityData'

// Weekly hours. entity_hours holds several kinds of hours per business
// (regular, happy_hour, delivery, breakfast, and imported "scraped_*" copies),
// so the weekly editor works on ONE kind, the first of: regular, a scraped
// copy, whatever is there. The other kinds are listed underneath and edited
// from the "Change or remove" list like any other row.

const ORDER = [1, 2, 3, 4, 5, 6, 0] // Monday first
const hhmm = (t) => (t ? String(t).slice(0, 5) : '')

export function baseKind(rows) {
  const kinds = [...new Set(rows.map((r) => r.hours_type || 'regular'))]
  return kinds.includes('regular') ? 'regular' : kinds.find((k) => k.startsWith('scraped')) || kinds[0] || 'regular'
}

export default function HoursSection({ entity, onChanged }) {
  const rows = useMemo(() => entity.hours || [], [entity.hours])
  const kind = baseKind(rows)
  const base = rows.filter((r) => (r.hours_type || 'regular') === kind)
  const others = rows.filter((r) => (r.hours_type || 'regular') !== kind)
  const [editing, setEditing] = useState(false)

  const byDay = useMemo(() => {
    const map = new Map()
    for (const r of base) map.set(r.day_of_week, [...(map.get(r.day_of_week) || []), r])
    return map
  }, [base])

  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function open() {
    const next = {}
    for (const d of ORDER) {
      const r = byDay.get(d)?.[0]
      next[d] = { closed: !!r?.is_closed, opens: hhmm(r?.opens_at), closes: hhmm(r?.closes_at) }
    }
    setForm(next)
    setError('')
    setEditing(true)
  }

  const set = (d, patch) => setForm((f) => ({ ...f, [d]: { ...f[d], ...patch } }))

  async function save(e) {
    e.preventDefault()
    setError('')
    for (const d of ORDER) {
      const f = form[d]
      if ((byDay.get(d) || []).length > 1) continue
      if (!f.closed && (!!f.opens !== !!f.closes)) return setError(`${dayName(d)}: give both an opening and a closing time, or mark it closed.`)
    }
    setBusy(true)
    try {
      for (const d of ORDER) {
        const existing = byDay.get(d) || []
        if (existing.length > 1) continue // split shifts are edited row by row
        const f = form[d]
        const empty = !f.closed && !f.opens && !f.closes
        const values = f.closed
          ? { is_closed: true, opens_at: null, closes_at: null }
          : { is_closed: false, opens_at: f.opens || null, closes_at: f.closes || null }
        const r = existing[0]
        if (r) {
          const unchanged = !!r.is_closed === !!values.is_closed && hhmm(r.opens_at) === (values.opens_at || '') && hhmm(r.closes_at) === (values.closes_at || '')
          // An existing day whose times were cleared is still a change (it stops being closed / loses its times).
          if (!unchanged) await updateRow('entity_hours', r.id, values)
        } else if (!empty) {
          await createRow('entity_hours', { day_of_week: d, hours_type: 'regular', ...values })
        }
      }
      setEditing(false)
      onChanged?.()
    } catch (err) {
      setError(`${err.message} Some days may have saved; check the list and try again.`)
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <section className="panel">
        <h2>Edit weekly hours</h2>
        <form className="hours-editor" onSubmit={save}>
          {ORDER.map((d) => {
            const split = (byDay.get(d) || []).length > 1
            const f = form[d]
            return (
              <div key={d} className="hours-edit-row">
                <strong>{dayName(d)}</strong>
                {split ? (
                  <span className="claim-status">Split hours. Change them from the list below.</span>
                ) : (
                  <>
                    <label className="hours-closed">
                      <input type="checkbox" checked={f.closed} onChange={(e) => set(d, { closed: e.target.checked })} />
                      Closed
                    </label>
                    {!f.closed && (
                      <span className="hours-times">
                        <input type="time" aria-label={`${dayName(d)} opens`} value={f.opens} onChange={(e) => set(d, { opens: e.target.value })} />
                        <span aria-hidden="true">to</span>
                        <input type="time" aria-label={`${dayName(d)} closes`} value={f.closes} onChange={(e) => set(d, { closes: e.target.value })} />
                      </span>
                    )}
                  </>
                )}
              </div>
            )
          })}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div className="editor-actions">
            <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save hours'}</button>
            <button type="button" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
          </div>
        </form>
      </section>
    )
  }

  const sorted = [...base].sort((a, b) => ORDER.indexOf(a.day_of_week) - ORDER.indexOf(b.day_of_week))
  const otherKinds = [...new Set(others.map((r) => r.hours_type || 'regular'))]

  return (
    <section className="panel">
      <h2>Hours</h2>
      <div className="hours-grid">
        {sorted.map((h, i) => (
          <div key={h.id ?? `${h.day_of_week}-${i}`} className="hours-row">
            <span>{dayName(h.day_of_week)}</span>
            <span>{h.is_closed ? 'Closed' : `${fmtTime(h.opens_at)} – ${fmtTime(h.closes_at)}`}</span>
          </div>
        ))}
        {!sorted.length && <p className="claim-empty">No hours set yet.</p>}
      </div>
      {onChanged && (
        <button type="button" className="primary hours-edit-btn" onClick={open}>
          {sorted.length ? 'Edit weekly hours' : 'Set weekly hours'}
        </button>
      )}
      {otherKinds.map((k) => (
        <div key={k}>
          <h3>{k.replace(/_/g, ' ')}</h3>
          <div className="hours-grid">
            {others
              .filter((r) => (r.hours_type || 'regular') === k)
              .sort((a, b) => ORDER.indexOf(a.day_of_week) - ORDER.indexOf(b.day_of_week))
              .map((h, i) => (
                <div key={h.id ?? i} className="hours-row">
                  <span>{dayName(h.day_of_week)}</span>
                  <span>{h.is_closed ? 'Closed' : `${fmtTime(h.opens_at)} – ${fmtTime(h.closes_at)}`}</span>
                </div>
              ))}
          </div>
        </div>
      ))}
    </section>
  )
}
