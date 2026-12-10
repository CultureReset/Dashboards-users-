import { useState } from 'react'
import GenericSection from './GenericSection'
import RowEditor from '../components/RowEditor'
import { createRow, updateRow, deleteRow } from '../lib/writeEntityData'
import { tableFor } from '../lib/tableMap'
import { dayName, fmtTime } from '../lib/format'

// Tables whose rows arrive from guests or the platform. The owner reads them
// (and may answer a review) but does not author or delete them here.
const NOT_AUTHORED = new Set(['entity_reviews', 'entity_google_reviews'])

const PAGE = 12

// Sections whose rows hold items of their own (the items are added inside).
const GROUP_TABLES = new Set(['menu_sections', 'drink_sections', 'happy_hour_sections', 'entity_sections'])
// Weekly hours have their own editor; one-row-at-a-time add would only confuse.
const OWN_ADD = new Set(['entity_hours'])

// Wraps a discovered section with add / edit / delete. Works for any table,
// since both the display and the form derive from the data and schema.
export default function EditableSection({ section, onChanged, children }) {
  const [editing, setEditing] = useState(null) // row object, or 'new'
  const [showAll, setShowAll] = useState(false)

  // section.key is whatever the payload called this domain; writes need the
  // table it actually lives in. null means the API assembled it and there is
  // nothing to write back to.
  const table = section.table || tableFor(section.key)
  const isList = section.kind === 'list' && !!table && !NOT_AUTHORED.has(table)

  async function save(values) {
    // No slug argument: the server takes it from the session, which is the
    // only copy that was ever trustworthy.
    if (editing === 'new') await createRow(table, values)
    else await updateRow(table, editing.id, values)
    setEditing(null)
    onChanged?.()
  }

  async function remove() {
    await deleteRow(table, editing.id)
    setEditing(null)
    onChanged?.()
  }

  if (editing) {
    return (
      <div className="panel">
        <h2>{editing === 'new' ? `Add to ${section.label}` : `Edit ${section.label}`}</h2>
        <RowEditor
          table={table}
          row={editing === 'new' ? null : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
          onDelete={editing === 'new' ? null : remove}
        />
      </div>
    )
  }

  const rows = isList ? section.data : []
  const shown = showAll ? rows : rows.slice(0, PAGE)

  return (
    <>
      {isList && !OWN_ADD.has(table) && (
        <div className="section-tools section-tools-top">
          <button type="button" className="primary" onClick={() => setEditing('new')}>
            {GROUP_TABLES.has(table) ? '+ New section' : `+ Add to ${section.label}`}
          </button>
        </div>
      )}

      {children ?? <GenericSection section={section} />}

      {isList && rows.length > 0 && (
        <div className="panel manage-list">
          <h3>{GROUP_TABLES.has(table) ? 'Change or remove a section' : 'Change or remove'}</h3>
          <ul>
            {shown.map((row, i) => (
              <li key={row.id ?? i}>
                <span className="manage-label">{rowLabel(row, i)}</span>
                <button type="button" onClick={() => setEditing(row)} disabled={!row.id}>
                  Edit
                </button>
              </li>
            ))}
          </ul>
          {rows.length > PAGE && (
            <button type="button" className="auth-switch" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${rows.length}`}
            </button>
          )}
        </div>
      )}
    </>
  )
}

export function rowLabel(row, i) {
  const name =
    row.item_name || row.name || row.title || row.label || row.question ||
    row.event_name || row.special_name || row.section_name || row.fee_name ||
    row.tag_name || row.text || row.message || row.policy_type
  if (row.day_of_week != null && !name) {
    const times = row.is_closed ? 'Closed' : [fmtTime(row.opens_at), fmtTime(row.closes_at)].filter(Boolean).join(' – ')
    return [dayName(row.day_of_week), row.hours_type && row.hours_type !== 'regular' ? `(${row.hours_type})` : '', times]
      .filter(Boolean).join(' ')
  }
  if (name) return String(name).slice(0, 60)
  return `#${i + 1}`
}
