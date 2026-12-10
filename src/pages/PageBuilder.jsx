import { useMemo, useState } from 'react'
import { useAuth } from '../lib/AuthContext'
import { PUBLIC_SITE_BASE } from '../lib/config'
import {
  disableLayoutModule,
  enableLayoutModule,
  moveKey,
  saveLayoutOrder,
} from '../lib/layoutApi'
import { getColumns } from '../lib/schemaDiscovery'
import { TABLE_TO_API_KEY, tableFor } from '../lib/tableMap'
import { labelFor, iconFor } from '../lib/discoverSections'
import { rendererFor } from '../sections/registry'
import PhotosSection from '../sections/PhotosSection'
import GenericSection from '../sections/GenericSection'
import EditableSection from '../sections/EditableSection'
import EmptyState from '../components/EmptyState'

// "Page": the owner's public page as an ordered list of modules. Turn blocks
// on and off, put them in order, add one from the catalog, and jump into the
// editor for the data behind each. The server owns the list; this screen only
// asks it to change and shows what comes back.

const SCREEN_EDITORS = { profile: 'profile', calendar: 'calendar', facts: 'facts' }

export default function PageBuilder({
  state, // { status: 'loading'|'ready'|'unavailable'|'error', layout, error }
  onLayoutChange,
  onReload,
  merged,
  sections,
  onChanged,
  onOpenScreen,
}) {
  const { gcrSlug } = useAuth()
  const [busy, setBusy] = useState('') // module key or 'order'
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingKey, setEditingKey] = useState(null)
  const [dragKey, setDragKey] = useState(null)
  const [overKey, setOverKey] = useState(null)

  const layout = state.layout
  const modules = layout?.modules || []
  const enabled = useMemo(() => modules.filter((m) => m.enabled), [modules])
  const catalog = useMemo(() => modules.filter((m) => !m.enabled), [modules])
  const previewUrl = layout?.publicUrl || (gcrSlug ? `${PUBLIC_SITE_BASE}/business/${encodeURIComponent(gcrSlug)}` : null)

  if (state.status === 'loading') {
    return (
      <section className="panel page-builder" aria-busy="true">
        <h2>Page</h2>
        <div className="dashboard-loading"><div className="spinner" /><span>Loading your page layout…</span></div>
      </section>
    )
  }

  if (state.status === 'unavailable') {
    return (
      <section className="panel page-builder">
        <h2>Page</h2>
        <div className="notice" role="status">
          <strong>Page layout is not enabled yet.</strong>
          <p className="claim-sub">
            Choosing and ordering the blocks on your public page is coming to your account.
            Nothing is wrong, and everything else in your dashboard works as usual.
          </p>
          {previewUrl && <a href={previewUrl} target="_blank" rel="noreferrer noopener">View your public page</a>}
        </div>
      </section>
    )
  }

  if (state.status === 'error') {
    return (
      <section className="panel page-builder">
        <h2>Page</h2>
        <p className="auth-error" role="alert">Could not load your page layout: {state.error}</p>
        <button type="button" className="secondary" onClick={onReload}>Try again</button>
      </section>
    )
  }

  const announce = (text) => {
    setNotice(text)
  }

  // Run one change against the API; the answer is the new layout.
  async function run(key, work, success) {
    setBusy(key)
    setError('')
    try {
      const next = await work()
      onLayoutChange(next)
      announce(success)
      return true
    } catch (err) {
      setError(err.body?.error || err.message || 'That did not save.')
      return false
    } finally {
      setBusy('')
    }
  }

  const toggle = (m) =>
    run(
      m.key,
      () => (m.enabled ? disableLayoutModule(m.key) : enableLayoutModule(m.key)),
      m.enabled ? `${m.label} turned off.` : `${m.label} added to your page.`,
    )

  // Reorder works on the enabled list but the API wants every key, so the
  // disabled ones keep their relative place after the enabled ones.
  function reorder(from, to) {
    if (from === to) return
    const keys = enabled.map((m) => m.key)
    const next = moveKey(keys, from, to)
    const full = [...next, ...catalog.map((m) => m.key)]
    const moved = enabled[from]
    run(
      'order',
      () => saveLayoutOrder(full),
      `${moved.label} moved to position ${to + 1} of ${keys.length}.`,
    )
  }

  const movable = (m) => !m.locked && !m.admin_only

  const editing = editingKey ? modules.find((m) => m.key === editingKey) : null
  if (editing) {
    return (
      <ModuleEditor
        module={editing}
        merged={merged}
        sections={sections}
        onBack={() => setEditingKey(null)}
        onChanged={onChanged}
        onOpenScreen={onOpenScreen}
      />
    )
  }

  return (
    <section className="panel page-builder">
      <div className="page-builder-head">
        <h2>Page</h2>
        {previewUrl && (
          <a className="secondary page-preview-link" href={previewUrl} target="_blank" rel="noreferrer noopener">
            Preview public page
          </a>
        )}
      </div>
      <p className="claim-sub">
        These are the blocks on your public page, in order.
        {layout.source === 'default' && ' You are on the standard layout for your kind of business; change anything and it becomes yours.'}
      </p>

      <div className="sr-only" aria-live="polite" role="status">{notice}</div>
      {error && <p className="auth-error" role="alert">{error}</p>}

      {enabled.length === 0 ? (
        <div className="empty-state" role="status">
          <p className="empty-state-title">No blocks are on your page.</p>
          <p className="claim-sub">Add one from the list below to get started.</p>
        </div>
      ) : (
        <ol className="module-list" aria-label="Blocks on your page, in order">
          {enabled.map((m, i) => (
            <li
              key={m.key}
              className={`module-row${dragKey === m.key ? ' dragging' : ''}${overKey === m.key && dragKey !== m.key ? ' drag-over' : ''}`}
              draggable={movable(m) && !busy}
              onDragStart={(e) => {
                setDragKey(m.key)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', m.key)
              }}
              onDragOver={(e) => { if (dragKey) { e.preventDefault(); setOverKey(m.key) } }}
              onDragEnd={() => { setDragKey(null); setOverKey(null) }}
              onDrop={(e) => {
                e.preventDefault()
                const from = enabled.findIndex((x) => x.key === dragKey)
                setDragKey(null)
                setOverKey(null)
                if (from >= 0) reorder(from, i)
              }}
            >
              <div className="module-move" role="group" aria-label={`Move ${m.label}`}>
                <button
                  type="button"
                  aria-label={`Move ${m.label} up`}
                  disabled={!!busy || !movable(m) || i === 0}
                  onClick={() => reorder(i, i - 1)}
                >
                  <span aria-hidden="true">▲</span>
                </button>
                <button
                  type="button"
                  aria-label={`Move ${m.label} down`}
                  disabled={!!busy || !movable(m) || i === enabled.length - 1}
                  onClick={() => reorder(i, i + 1)}
                >
                  <span aria-hidden="true">▼</span>
                </button>
              </div>
              <div className="module-body">
                <div className="module-title">
                  <strong>{m.label}</strong>
                  <ModuleBadges m={m} />
                </div>
                {m.description && <small className="module-desc">{m.description}</small>}
              </div>
              <div className="module-actions">
                <button type="button" onClick={() => setEditingKey(m.key)} aria-label={`Edit ${m.label}`}>Edit</button>
                {movable(m) ? (
                  <label className="module-switch">
                    <input
                      type="checkbox"
                      role="switch"
                      checked
                      disabled={!!busy}
                      onChange={() => toggle(m)}
                      aria-label={`Show ${m.label} on your page`}
                    />
                    <span>{busy === m.key ? 'Saving…' : 'On'}</span>
                  </label>
                ) : (
                  <span className="off-tag" title="This block is managed for you">
                    {m.admin_only ? 'Managed by staff' : 'Always on'}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      <h3>Add module</h3>
      {catalog.length === 0 ? (
        <p className="claim-empty">Every available module is already on your page.</p>
      ) : (
        <ul className="module-catalog" aria-label="Modules you can add">
          {catalog.map((m) => (
            <li key={m.key} className="module-row module-row-off">
              <div className="module-body">
                <div className="module-title">
                  <strong>{m.label}</strong>
                  <ModuleBadges m={m} />
                </div>
                {m.description && <small className="module-desc">{m.description}</small>}
              </div>
              <div className="module-actions">
                {movable(m) ? (
                  <button type="button" className="primary" disabled={!!busy} onClick={() => toggle(m)} aria-label={`Add ${m.label} to your page`}>
                    {busy === m.key ? 'Adding…' : 'Add'}
                  </button>
                ) : (
                  <span className="off-tag">{m.admin_only ? 'Managed by staff' : 'Not available'}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ModuleBadges({ m }) {
  return (
    <>
      {m.configured ? <span className="badge badge-ok">Configured</span> : <span className="badge badge-todo">Not set up</span>}
      {m.locked && <span className="badge">Locked</span>}
      {m.admin_only && <span className="badge">Staff only</span>}
    </>
  )
}

// Edit the data behind one module, reusing the same sections the main
// dashboard uses: a dedicated renderer when the registry has one, otherwise
// the schema-driven generic editor, otherwise an empty state with
// "Add your first".
function ModuleEditor({ module: m, merged, sections, onBack, onChanged, onOpenScreen }) {
  const tables = m.source_tables
  const [table, setTable] = useState(tables[0] || null)
  const screen = SCREEN_EDITORS[m.editor]

  const body = (() => {
    if (screen) {
      return (
        <div className="empty-state">
          <p>{m.label} is edited on its own screen.</p>
          <button type="button" className="primary" onClick={() => onOpenScreen?.(screen)}>Open {labelFor(screen)}</button>
        </div>
      )
    }
    if (!table) {
      return <p className="claim-empty">This module has no editable data. It is set up for you.</p>
    }
    const key = TABLE_TO_API_KEY[table] || table
    const section = sections.find((s) => s.key === key || tableFor(s.key) === table)
    if (table === 'entity_photos') return <PhotosSection key="photos" />
    if (!section || section.empty) {
      return (
        <EmptyState
          label={m.label}
          noun={m.label.toLowerCase().replace(/s$/, '')}
          table={table}
          canAdd={table !== 'entity_reviews'}
          reason={`Nothing added yet, so this block is missing from your public page.`}
          onChanged={onChanged}
        />
      )
    }
    const Custom = rendererFor(section, getColumns(table))
    return (
      <EditableSection key={section.key} section={section} onChanged={onChanged}>
        {Custom ? (
          <Custom entity={merged} section={section} columns={getColumns(table)} onChanged={onChanged} />
        ) : (
          <GenericSection entity={merged} section={section} />
        )}
      </EditableSection>
    )
  })()

  return (
    <div className="page-builder-editor">
      <div className="panel">
        <button type="button" className="auth-switch" onClick={onBack}>← Back to Page</button>
        <h2>{iconFor(TABLE_TO_API_KEY[table] || table || m.key)} {m.label}</h2>
        {m.description && <p className="claim-sub">{m.description}</p>}
        {tables.length > 1 && (
          <div className="module-tabs" role="tablist" aria-label={`${m.label} data`}>
            {tables.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={t === table}
                className={t === table ? 'active' : ''}
                onClick={() => setTable(t)}
              >
                {labelFor(TABLE_TO_API_KEY[t] || t)}
              </button>
            ))}
          </div>
        )}
      </div>
      {body}
    </div>
  )
}
