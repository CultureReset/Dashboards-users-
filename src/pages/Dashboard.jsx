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
import Facts from './Facts'
import Setup from './Setup'
import BusinessProfile from './BusinessProfile'
import { fetchAutomations } from '../lib/automations'

export default function Dashboard() {
  const { gcrSlug, businessName } = useAuth()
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
  const [showFacts, setShowFacts] = useState(false)
  const [showSetup, setShowSetup] = useState(true)
  const [showProfile, setShowProfile] = useState(false)
  const [profileDirty, setProfileDirty] = useState(false)
  const [automationsCount, setAutomationsCount] = useState(0)
  const [ownerModules, setOwnerModules] = useState([])
  const [ownerVisibleTables, setOwnerVisibleTables] = useState(null)
  const [modulesApiAvailable, setModulesApiAvailable] = useState(false)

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
    return polishOwnerSections(next, {
      ownerVisibleTables: modulesApiAvailable ? ownerVisibleTables : null,
      tableFor,
    })
  }, [discovered, ownerModules, merged, modulesApiAvailable, ownerVisibleTables])

  useEffect(() => {
    if (sections.length && !sections.some((s) => s.key === activeKey)) {
      setActiveKey(sections[0].key)
    }
  }, [sections, activeKey])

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

  const clearOverlays = () => {
    setShowSetup(false)
    setShowProfile(false)
    setAdding(false)
    setShowApps(false)
    setShowGhost(false)
    setShowStore(false)
    setShowPlatform(false)
    setShowAutomations(false)
    setShowCalendar(false)
    setShowFacts(false)
  }

  // Leaving the profile with unsaved edits asks first. Every way out is a click in the top bar or bottom nav, so one
  // capture-phase check covers them all; the Profile tab itself is the page you are already on.
  const guardUnsaved = (event) => {
    if (!showProfile || !profileDirty) return
    const nav = event.target.closest?.('.bottom-nav, .topbar, .top-bar')
    const button = event.target.closest?.('button')
    if (!nav || !button || button.dataset.keepProfile) return
    if (!window.confirm('You have unsaved changes to your business profile. Leave without saving?')) {
      event.stopPropagation()
      event.preventDefault()
    }
  }

  return (
    <div className="dashboard-shell" onClickCapture={guardUnsaved}>
      <TopBar
        businessName={entity?.name || businessName}
        sections={sections}
        activeKey={showSetup || showProfile || adding || showCalendar || showFacts || showApps || showGhost || showStore || showPlatform || showAutomations ? null : activeKey}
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
      <MainContent empty={!showSetup && !showProfile && !adding && !showApps && !showGhost && !showStore && !showPlatform && !showAutomations && !showCalendar && !showFacts && sections.length === 0} onAdd={() => { clearOverlays(); setAdding(true) }}>
        {showSetup ? (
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
            if (profile?.name) setEntity((e) => (e ? { ...e, name: profile.name } : e))
          }} />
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
            industry={entity?.entity_type}
            allTables={allTables}
            activeKeys={sections.map((s) => s.key)}
            onCancel={() => setAdding(false)}
            onDone={(table) => {
              setAdding(false)
              // The new row makes this table a section on the next pass.
              setActiveKey(TABLE_TO_API_KEY[table] || table)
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
        onSetup={() => { clearOverlays(); setShowSetup(true) }}
        setup={showSetup}
        onProfile={() => { clearOverlays(); setShowProfile(true) }}
        profile={showProfile}
        sections={sections}
        activeKey={showSetup || showProfile || showApps || showGhost || showStore || showPlatform || showAutomations || showCalendar || showFacts ? null : activeKey}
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
