import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useAuth } from '../lib/AuthContext'
import { fetchEntity } from '../lib/gcrApi'
import { fetchEntityTables, getColumns } from '../lib/schemaDiscovery'
import { fetchTablesForSlug, readTableCache } from '../lib/entityTables'
import { discoverSections, mergeEntitySources } from '../lib/discoverSections'
import {
  sectionsFromEnabledModules,
  mergeModuleAndDiscoveredSections,
  polishOwnerSections,
} from '../lib/moduleNav'
import { fetchOwnerModules } from '../lib/modulesApi'
import { TABLE_TO_API_KEY, tableFor } from '../lib/tableMap'
import { rendererFor } from '../sections/registry'
import PhotosSection from '../sections/PhotosSection'
import GenericSection from '../sections/GenericSection'
import EditableSection from '../sections/EditableSection'
import EmptyModulePanel from '../components/EmptyModulePanel'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import MainContent from '../components/MainContent'
import AddSection from '../components/AddSection'
import AppStore from './AppStore'
import Ghost from './Ghost'
import Store from './Store'
import { SongRequestOwnerSettings } from '../apps/song-request'
import { MerchStoreOwnerSettings } from '../apps/merch-store'
import Automations from './Automations'
import Platform from './Platform'
import Calendar from './Calendar'
import Visitors from './Visitors'
import Facts from './Facts'
import Setup from './Setup'
import BusinessProfile from './BusinessProfile'
import PageBuilder from './PageBuilder'
import Overview from './Overview'
import { fetchAutomations } from '../lib/automations'
import { fetchLayout, recommendedFromLayout } from '../lib/layoutApi'
import { useConfirm } from '../components/ConfirmDialog'
import { labelFor, iconFor } from '../lib/discoverSections'

export default function Dashboard() {
  const { gcrSlug, businessName } = useAuth()
  const confirm = useConfirm()
  const bypassGuard = useRef(false)
  const [entity, setEntity] = useState(null)
  const [tableRows, setTableRows] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tablesError, setTablesError] = useState('')
  // The full-page spinner is for the first load of a business. After an edit
  // the data refreshes quietly; blanking the page threw away the open editor.
  const loadedSlug = useRef(null)
  const [sweep, setSweep] = useState(null) // { done, total } while scanning
  const [activeKey, setActiveKey] = useState(null)
  const [reloadKey, setReloadKey] = useState(0) // bumped after an edit saves
  const [modulesReloadKey, setModulesReloadKey] = useState(0)
  const [allTables, setAllTables] = useState([]) // every slug table in the schema
  const [adding, setAdding] = useState(false)
  const [showApps, setShowApps] = useState(false)
  const [showGhost, setShowGhost] = useState(false)
  const [showStore, setShowStore] = useState(false)
  const [showPlatform, setShowPlatform] = useState(false)
  const [showAutomations, setShowAutomations] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  const [showVisitors, setShowVisitors] = useState(false)
  const [showFacts, setShowFacts] = useState(false)
  const [showOverview, setShowOverview] = useState(true)
  const [showSetup, setShowSetup] = useState(false)
  const [showPage, setShowPage] = useState(false)
  // Page layout: { status: 'loading'|'ready'|'unavailable'|'error', layout, error }
  const [layoutState, setLayoutState] = useState({ status: 'loading' })
  const [layoutReloadKey, setLayoutReloadKey] = useState(0)
  const [showProfile, setShowProfile] = useState(false)
  const [profileDirty, setProfileDirty] = useState(false)
  const [savedName, setSavedName] = useState(null) // name just saved in Profile; the public listing may not exist (hidden) or be cached
  const [automationsCount, setAutomationsCount] = useState(0)
  const [ownerModules, setOwnerModules] = useState([])
  const [ownerVisibleTables, setOwnerVisibleTables] = useState(null)
  const [modulesApiAvailable, setModulesApiAvailable] = useState(false)

  useEffect(() => { setSavedName(null) }, [gcrSlug])

  const refreshAll = useCallback(() => {
    setReloadKey((k) => k + 1)
    setModulesReloadKey((k) => k + 1)
  }, [])

  // The API payload — richest source for the domains it covers.
  useEffect(() => {
    let cancelled = false
    if (loadedSlug.current !== gcrSlug) setLoading(true)
    setError('')
    fetchEntity(gcrSlug)
      .then((data) => {
        if (!cancelled) setEntity(data)
      })
      .catch((err) => {
        if (cancelled) return
        // /api/gcr/entity/:slug is the PUBLIC listing, and it only serves
        // active listings. A new sign-up stays hidden until it is reviewed, so
        // a 404 here is normal for them — the owner's own data still comes
        // from /api/business/sections. Never let it block the dashboard.
        setEntity(null)
        setError(err?.status === 404 ? 'hidden' : err.message || 'Could not load your listing.')
      })
      .finally(() => {
        if (!cancelled) {
          loadedSlug.current = gcrSlug
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [gcrSlug, reloadKey])

  // Owner modules — GET /api/owner/modules (gcr-api-clean PR #80).
  // Session slug only; soft-fail to discovery when the endpoint is not deployed.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const result = await fetchOwnerModules()
      if (cancelled) return
      setModulesApiAvailable(!!result.available)
      setOwnerModules(result.modules || [])
      setOwnerVisibleTables(result.ownerVisibleTables ?? null)
    })()
    return () => {
      cancelled = true
    }
  }, [gcrSlug, modulesReloadKey])

  // Ask the database what tables exist right now, then sweep them for this
  // slug. The schema is re-read every load, so the dashboard follows the
  // database: new tables show up, dropped tables go away, column changes flow
  // through. Cached results only paint instantly while the fresh read runs.
  useEffect(() => {
    let cancelled = false

    const cached = readTableCache(gcrSlug)
    if (cached) setTableRows(cached)
    setTablesError('')

    ;(async () => {
      try {
        const tables = await fetchEntityTables()
        if (cancelled) return
        // Kept whole, not just the ones with rows — this is what the business
        // gets offered when they want to add something they don't have yet.
        setAllTables(tables)
        if (!cached) setSweep({ done: 0, total: tables.length })

        const fresh = await fetchTablesForSlug(gcrSlug, tables, {
          // Stream sections in as they land so the page fills progressively…
          onFound: (table, rows) => {
            if (!cancelled) setTableRows((prev) => ({ ...prev, [table]: rows }))
          },
          onProgress: (done, total) => {
            if (!cancelled && !cached) setSweep({ done, total })
          },
        })

        // …then replace wholesale, which is what drops tables that no longer
        // exist or no longer have data for this business.
        if (!cancelled) setTableRows(fresh)
      } catch (err) {
        // The public listing may still fill the page, but the owner's own rows
        // (and every edit button) come from here. Say so instead of showing a
        // dashboard that quietly lacks half its sections.
        if (!cancelled) setTablesError(err?.message || 'Could not load your sections.')
      } finally {
        if (!cancelled) setSweep(null)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [gcrSlug, reloadKey])

  // Page layout. 503/404 means "not enabled yet": the rest of the dashboard
  // carries on exactly as it did before.
  useEffect(() => {
    let cancelled = false
    setLayoutState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }))
    fetchLayout()
      .then((result) => {
        if (cancelled) return
        setLayoutState(result.available ? { status: 'ready', layout: result.layout } : { status: 'unavailable' })
      })
      .catch((err) => {
        if (!cancelled) setLayoutState({ status: 'error', error: err?.message || 'Unknown error' })
      })
    return () => { cancelled = true }
  }, [gcrSlug, layoutReloadKey])

  // How many automations the operator has pushed here, for the tab badge.
  // Failure is silent: the tab still opens, and the page explains itself.
  useEffect(() => {
    let cancelled = false
    fetchAutomations()
      .then((data) => { if (!cancelled) setAutomationsCount((data.automations || []).length) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [gcrSlug, reloadKey])

  const merged = useMemo(
    () => mergeEntitySources(entity, tableRows),
    [entity, tableRows]
  )

  // Data-discovered sections (existing behavior). Always kept.
  const discovered = useMemo(() => discoverSections(merged), [merged])

  // When the modules API is available, union enabled modules (with empty
  // stubs) onto discovery. When it is not, behave exactly as before.
  const sections = useMemo(() => {
    let next
    if (!modulesApiAvailable) {
      next = discovered
    } else {
      const fromModules = sectionsFromEnabledModules(ownerModules, merged)
      next = mergeModuleAndDiscoveredSections(discovered, fromModules)
    }
    // Modules switched on in the page layout stay visible as tabs even with no
    // rows, so the owner can add the first one instead of the tab vanishing.
    if (layoutState.status === 'ready') {
      const have = new Set(next.map((x) => x.key))
      for (const m of layoutState.layout.modules) {
        if (!m.enabled || m.admin_only) continue
        const table = m.source_tables[0]
        if (!table) continue
        const key = TABLE_TO_API_KEY[table] || table
        if (have.has(key)) continue
        have.add(key)
        next = [...next, { key, table, label: m.label || labelFor(key), icon: iconFor(key), kind: 'list', data: [], empty: true, fromModule: true, fromLayout: true }]
      }
    }
    return polishOwnerSections(next, {
      ownerVisibleTables: modulesApiAvailable ? ownerVisibleTables : null,
      tableFor,
    })
  }, [discovered, ownerModules, merged, modulesApiAvailable, ownerVisibleTables, layoutState])

  // A section just created from Add is not in the list until the refresh lands; keep it selected meanwhile (with a
  // time limit so a key that never appears cannot leave a blank page).
  const [pendingKey, setPendingKey] = useState(null)
  useEffect(() => {
    if (!pendingKey) return undefined
    const t = setTimeout(() => setPendingKey(null), 8000)
    return () => clearTimeout(t)
  }, [pendingKey])
  useEffect(() => {
    if (pendingKey && pendingKey === activeKey && !sections.some((s) => s.key === activeKey)) return
    if (sections.length && !sections.some((s) => s.key === activeKey)) {
      setActiveKey(sections[0].key)
    }
  }, [sections, activeKey, pendingKey])

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner" />
        <span>Loading your business…</span>
      </div>
    )
  }

  const active = sections.find((s) => s.key === activeKey)
  // Columns for the table behind this section, so the renderer can be chosen
  // from its shape rather than from its name.
  const activeColumns = active ? getColumns(tableFor(active.key) || active.key) : []
  const Custom = rendererFor(active, activeColumns)

  const layoutTables = layoutState.status === 'ready' ? recommendedFromLayout(layoutState.layout) : null

  const clearOverlays = () => {
    setShowOverview(false)
    setShowPage(false)
    setShowSetup(false)
    setShowProfile(false)
    setAdding(false)
    setShowApps(false)
    setShowGhost(false)
    setShowStore(false)
    setShowPlatform(false)
    setShowAutomations(false)
    setShowCalendar(false)
    setShowVisitors(false)
    setShowFacts(false)
  }

  // Leaving the profile with unsaved edits asks first. Every way out is a click in the top bar or bottom nav, so one
  // capture-phase check covers them all; the Profile tab itself is the page you are already on.
  const guardUnsaved = (event) => {
    if (bypassGuard.current || !showProfile || !profileDirty) return
    const nav = event.target.closest?.('.bottom-nav, .topbar, .top-bar')
    const button = event.target.closest?.('button')
    if (!nav || !button || button.dataset.keepProfile) return
    event.stopPropagation()
    event.preventDefault()
    confirm({
      title: 'Leave without saving?',
      message: 'You have unsaved changes to your business profile. Leave without saving?',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay and keep editing',
      danger: true,
    }).then((leave) => {
      if (!leave) return
      // Replay the click the owner meant, past the guard.
      bypassGuard.current = true
      try { button.click() } finally { bypassGuard.current = false }
    })
  }

  return (
    <div className="dashboard-shell" onClickCapture={guardUnsaved}>
      <TopBar
        businessName={savedName || entity?.name || businessName}
        sections={sections}
        activeKey={showOverview || showPage || showSetup || showProfile || adding || showCalendar || showVisitors || showFacts || showApps || showGhost || showStore || showPlatform || showAutomations ? null : activeKey}
        onSelect={(key) => {
          clearOverlays()
          setActiveKey(key)
        }}
      />
      {error && (
        <div className="sweep-status listing-status" role="status">
          {error === 'hidden'
            ? 'Your listing is hidden from the public site until it is reviewed. You can keep adding your information here.'
            : `Some of your listing could not be loaded: ${error}`}
          {error !== 'hidden' && (
            <button type="button" className="secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          )}
        </div>
      )}
      {tablesError && (
        <div className="sweep-status listing-status" role="alert">
          Your sections could not be loaded ({tablesError}). What you see may be incomplete.
          <button type="button" className="secondary" onClick={() => setReloadKey((k) => k + 1)}>
            Try again
          </button>
        </div>
      )}
      {sweep && (
        <div className="sweep-status">
          Checking your data… {sweep.done}/{sweep.total}
        </div>
      )}
      <MainContent empty={!showOverview && !showPage && !showSetup && !showProfile && !adding && !showApps && !showGhost && !showStore && !showPlatform && !showAutomations && !showCalendar && !showVisitors && !showFacts && sections.length === 0} onAdd={() => { clearOverlays(); setAdding(true) }}>
        {showOverview ? (
          <Overview
            entity={entity}
            businessName={businessName}
            merged={merged}
            sections={sections}
            layoutState={layoutState}
            tablesError={tablesError}
            onOpen={(target) => {
              clearOverlays()
              if (target === 'profile') setShowProfile(true)
              else if (target === 'page') setShowPage(true)
              else if (target === 'setup') setShowSetup(true)
              else if (target === 'visitors') setShowVisitors(true)
              else if (sections.some((x) => x.key === target)) setActiveKey(target)
              else setAdding(true)
            }}
          />
        ) : showPage ? (
          <PageBuilder
            state={layoutState}
            onLayoutChange={(layout) => setLayoutState({ status: 'ready', layout })}
            onReload={() => setLayoutReloadKey((k) => k + 1)}
            merged={merged}
            sections={sections}
            onChanged={() => setReloadKey((k) => k + 1)}
            onOpenScreen={(target) => {
              clearOverlays()
              if (target === 'profile') setShowProfile(true)
              if (target === 'calendar') setShowCalendar(true)
              if (target === 'facts') setShowFacts(true)
            }}
          />
        ) : showSetup ? (
          <Setup entity={entity || { slug: gcrSlug, name: businessName }} onOpen={(target) => {
            clearOverlays()
            if (target === 'profile') setShowProfile(true)
            if (target === 'data') setAdding(true)
            if (target === 'store') setShowStore(true)
            if (target === 'calendar') setShowCalendar(true)
            if (target === 'facts') setShowFacts(true)
            if (target === 'tools') setShowApps(true)
            if (target === 'automations') setShowAutomations(true)
            if (target === 'ghost') setShowGhost(true)
          }} />
        ) : showProfile ? (
          <BusinessProfile onDirtyChange={setProfileDirty} onSaved={(profile) => {
            // The public listing is cached, so re-fetching it now would show the old name. Reflect the new one directly.
            if (profile?.name) {
              setSavedName(profile.name)
              setEntity((e) => (e ? { ...e, name: profile.name } : e))
            }
          }} />
        ) : showVisitors ? (
          <Visitors />
        ) : showCalendar ? (
          <Calendar />
        ) : showFacts ? (
          <Facts />
        ) : showPlatform ? (
          <Platform />
        ) : showStore ? (
          <Store onChanged={refreshAll} />
        ) : showGhost ? (
          <Ghost />
        ) : showAutomations ? (
          <Automations onCountChange={setAutomationsCount} />
        ) : showApps ? (
          <AppStore />
        ) : adding ? (
          <AddSection
            industry={entity?.entity_type || layoutState.layout?.entityType}
            layoutTables={layoutTables}
            allTables={allTables}
            activeKeys={sections.map((s) => s.key)}
            onCancel={() => setAdding(false)}
            onDone={(table) => {
              setAdding(false)
              // The new row makes this table a section on the next pass.
              setActiveKey(TABLE_TO_API_KEY[table] || table)
              setPendingKey(TABLE_TO_API_KEY[table] || table)
              refreshAll()
            }}
          />
        ) : activeKey === 'song-request' || activeKey === 'song_request' ? (
          <SongRequestOwnerSettings slug={gcrSlug} />
        ) : activeKey === 'merch-store' || activeKey === 'merch_store' || activeKey === 'shop' ? (
          <MerchStoreOwnerSettings slug={gcrSlug} />
        ) : active && tableFor(active.key) === 'entity_photos' ? (
          // Photos manage themselves (upload, cover, captions) and must show
          // even with no rows yet, so an empty business can add its first one.
          <PhotosSection key="photos" />
        ) : active?.empty ? (
          <EmptyModulePanel
            section={active}
            onChanged={() => setReloadKey((k) => k + 1)}
            onAdd={() => {
              clearOverlays()
              setAdding(true)
            }}
          />
        ) : (
          active && (
            <EditableSection
              key={active.key}
              section={active}
              onChanged={() => setReloadKey((k) => k + 1)}
            >
              {Custom ? (
                <Custom entity={merged} section={active} columns={activeColumns} onChanged={() => setReloadKey((k) => k + 1)} />
              ) : (
                <GenericSection entity={merged} section={active} />
              )}
            </EditableSection>
          )
        )}
      </MainContent>
      <BottomNav
        onOverview={() => { clearOverlays(); setShowOverview(true) }}
        overview={showOverview}
        onSetup={() => { clearOverlays(); setShowSetup(true) }}
        setup={showSetup}
        onPage={() => { clearOverlays(); setShowPage(true) }}
        page={showPage}
        onProfile={() => { clearOverlays(); setShowProfile(true) }}
        profile={showProfile}
        sections={sections}
        activeKey={showOverview || showPage || showSetup || showProfile || showApps || showGhost || showStore || showPlatform || showAutomations || showCalendar || showVisitors || showFacts ? null : activeKey}
        onSelect={(key) => {
          clearOverlays()
          setActiveKey(key)
        }}
        onAdd={() => { clearOverlays(); setAdding(true) }}
        adding={adding}
        onApps={() => { clearOverlays(); setShowApps(true) }}
        apps={showApps}
        onCalendar={() => { clearOverlays(); setShowCalendar(true) }}
        calendar={showCalendar}
        onVisitors={() => { clearOverlays(); setShowVisitors(true) }}
        visitors={showVisitors}
        onFacts={() => { clearOverlays(); setShowFacts(true) }}
        facts={showFacts}
        onPlatform={() => { clearOverlays(); setShowPlatform(true) }}
        platform={showPlatform}
        onStore={() => { clearOverlays(); setShowStore(true) }}
        store={showStore}
        onGhost={() => { clearOverlays(); setShowGhost(true) }}
        ghost={showGhost}
        onAutomations={() => { clearOverlays(); setShowAutomations(true) }}
        automations={showAutomations}
        automationsCount={automationsCount}
      />
    </div>
  )
}
