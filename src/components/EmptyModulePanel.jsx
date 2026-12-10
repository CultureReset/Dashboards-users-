import EmptyState from './EmptyState'
import { tableFor } from '../lib/tableMap'

// Tables guests (not the owner) write to: nothing to "add" by hand.
const GUEST_WRITTEN = new Set(['entity_reviews', 'entity_google_reviews'])

/**
 * Shown when a module is on for this business (installed, or enabled in the
 * page layout) but has no rows yet. Keeps the tab visible and says why.
 */
export default function EmptyModulePanel({ section, onAdd, onChanged }) {
  const label = section?.label || 'This section'
  const table = section?.table || (section ? tableFor(section.key) : null)
  const why = section?.fromLayout
    ? 'It is switched on in your page layout, but the block stays off your public page until it has something in it.'
    : 'This is on for your business, but nothing has been added yet.'
  return (
    <EmptyState
      label={label}
      noun={/^team$/i.test(label) ? 'team member' : label.toLowerCase().replace(/ies$/, 'y').replace(/([^s])s$/, '$1')}
      table={table || null}
      canAdd={!GUEST_WRITTEN.has(table)}
      reason={GUEST_WRITTEN.has(table) ? `${why} Reviews come from your guests; you can reply once they arrive.` : why}
      onAdd={onAdd}
      onChanged={onChanged}
    />
  )
}
