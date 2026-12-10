import { useState } from 'react'
import RowEditor from './RowEditor'
import { createRow, updateRow, deleteRow } from '../lib/writeEntityData'

// The rows inside one section: the dishes under "Appetizers", the happy-hour
// drinks, the priced items in an offering group. They live in their own table
// (menu_items, drink_items, happy_hour_items, entity_section_items) keyed by
// section_id, and until now nothing in the dashboard could add or change one,
// so an owner could rename "Appetizers" but never fix a price.
//
// The API stamps the business from the session. `fixed` carries the one value
// this component supplies, section_id, and only ever for a section the owner
// already sees in their own list. Items with no section (the "Menu" group the
// public listing makes up) are created with none, like the rest of them.

export default function ItemList({ table, fixed, items = [], onChanged, renderItem, noun = 'item' }) {
  const [editing, setEditing] = useState(null) // row, or 'new'

  async function save(values) {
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
      <div className="item-editor">
        <h4>{editing === 'new' ? `Add ${noun}` : `Edit ${noun}`}</h4>
        <RowEditor
          table={table}
          row={editing === 'new' ? null : editing}
          fixed={fixed}
          onSave={save}
          onCancel={() => setEditing(null)}
          onDelete={editing === 'new' ? null : remove}
        />
      </div>
    )
  }

  return (
    <div className="item-list">
      {items.length === 0 && <p className="claim-empty">Nothing in here yet.</p>}
      {items.map((item) => (
        <div key={item.id} className="item-row">
          <div className="item-row-body">{renderItem(item)}</div>
          {onChanged && item.id && (
            <button type="button" className="item-edit" onClick={() => setEditing(item)} aria-label={`Edit ${item.item_name || noun}`}>
              Edit
            </button>
          )}
        </div>
      ))}
      {onChanged && fixed && (
        <button type="button" className="item-add" onClick={() => setEditing('new')}>
          + Add {noun}
        </button>
      )}
    </div>
  )
}
