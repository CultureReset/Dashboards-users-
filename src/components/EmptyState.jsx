import { useState } from 'react'
import RowEditor from './RowEditor'
import { createRow } from '../lib/writeEntityData'
import { getColumns, isEditableColumn } from '../lib/schemaDiscovery'

/**
 * A section with nothing in it yet. Used instead of `return null` so an owner
 * can tell "none yet" from "failed to load", sees why the section is here (or
 * why it is missing from the public page) and has a way in.
 *
 *   <EmptyState label="Events" noun="event" table="entity_events"
 *               reason="..." onChanged={...} />
 *
 * `table` makes "Add your first …" open the schema-driven form right here.
 * Without a table (or with `canAdd={false}`, e.g. reviews, which guests write)
 * only the explanation shows. `onAdd` is a fallback when the schema for the
 * table has not loaded.
 */
export default function EmptyState({
  label,
  noun,
  table = null,
  reason = '',
  hiddenCount = 0,
  canAdd = true,
  onChanged,
  onAdd,
  fixed,
}) {
  const [adding, setAdding] = useState(false)
  const thing = noun || String(label || 'item').toLowerCase()
  const plural = /[^aeiou]y$/.test(thing) ? `${thing.slice(0, -1)}ies` : `${thing}s`
  const editable = table ? getColumns(table).filter(isEditableColumn).length > 0 : false

  if (adding && table) {
    return (
      <section className="panel">
        <h2>Add your first {thing}</h2>
        <RowEditor
          table={table}
          row={null}
          fixed={fixed}
          onSave={async (values) => {
            await createRow(table, values)
            setAdding(false)
            onChanged?.()
          }}
          onCancel={() => setAdding(false)}
          onDelete={null}
        />
      </section>
    )
  }

  return (
    <section className="panel empty-state" aria-label={`${label} is empty`}>
      <h2>{label}</h2>
      <p className="empty-state-title">
        {hiddenCount > 0
          ? `All ${hiddenCount} ${hiddenCount === 1 ? `${thing} is` : `${plural} are`} hidden from guests.`
          : `No ${plural} yet.`}
      </p>
      {reason && <p className="claim-sub">{reason}</p>}
      {canAdd && (table || onAdd) && (
        <button
          type="button"
          className="primary"
          onClick={() => (table && editable ? setAdding(true) : onAdd?.())}
          disabled={!(table && editable) && !onAdd}
        >
          Add your first {thing}
        </button>
      )}
    </section>
  )
}
