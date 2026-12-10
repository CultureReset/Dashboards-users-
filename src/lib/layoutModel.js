// Pure layout helpers (no network), importable from node scripts.

/** True when the layout feature simply is not there yet. */
export function isLayoutUnavailable(error) {
  if (!error || typeof error.status !== 'number') return false
  return (
    error.status === 404 ||
    error.status === 405 ||
    error.status === 501 ||
    error.status === 503 ||
    error.body?.code === 'layout_unavailable'
  )
}

/** Normalise a layout payload into a stable shape, modules sorted by sort_order. */
export function normalizeLayout(raw) {
  const modules = (Array.isArray(raw?.modules) ? raw.modules : [])
    .filter((m) => m && m.key)
    .map((m, i) => ({
      key: String(m.key),
      label: m.label || String(m.key).replace(/_/g, ' '),
      description: m.description || '',
      editor: m.editor || null,
      source_tables: Array.isArray(m.source_tables) ? m.source_tables : [],
      enabled: m.enabled === true,
      sort_order: Number.isFinite(Number(m.sort_order)) ? Number(m.sort_order) : i,
      settings: m.settings && typeof m.settings === 'object' ? m.settings : {},
      configured: m.configured === true,
      admin_only: m.admin_only === true,
      locked: m.locked === true,
    }))
    .sort((a, b) => a.sort_order - b.sort_order)
  return {
    slug: raw?.slug || null,
    entityType: raw?.entity_type || null,
    source: raw?.source === 'custom' ? 'custom' : 'default',
    publicUrl: typeof raw?.public_url === 'string' ? raw.public_url : null,
    modules,
  }
}

/** Pure: move one key within a list of keys. Returns a new array. */
export function moveKey(keys, from, to) {
  if (from === to || from < 0 || to < 0 || from >= keys.length || to >= keys.length) return keys
  const next = [...keys]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** Layout module -> table names to prefer for the recommended-sections list. */
export function recommendedFromLayout(layout) {
  if (!layout?.modules?.length) return null
  const seen = new Set()
  const out = []
  for (const m of layout.modules) {
    if (m.admin_only) continue
    for (const t of m.source_tables) {
      if (!seen.has(t)) { seen.add(t); out.push(t) }
    }
  }
  return out.length ? out : null
}
