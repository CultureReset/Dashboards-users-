// One tab per discovered section, plus a permanent Add tab.
//
// Add is always present, including when a business has no sections at all —
// that is the whole point of it. A business that has never entered anything
// still gets a way in.
//
// Accessibility: the active tab carries aria-current="page", every tab has an
// aria-label (the visible label, plus a count where there is one) and the
// emoji icons are aria-hidden so a screen reader does not read them out.

function NavButton({ icon, label, active, onClick, className = '', count, ariaLabel }) {
  const accessible = ariaLabel || (count > 0 ? `${label}, ${count}` : label)
  return (
    <button
      type="button"
      className={`bottom-nav-item${className ? ` ${className}` : ''}${active ? ' active' : ''}`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={accessible}
    >
      <span className="bottom-nav-icon" aria-hidden="true">
        {icon}
        {count > 0 && <span className="bottom-nav-count">{count}</span>}
      </span>
      <span className="bottom-nav-label">{label}</span>
    </button>
  )
}

export default function BottomNav({ sections, activeKey, onSelect, onAdd, adding, onApps, apps, onCalendar, calendar, onVisitors, visitors, onPlatform, platform, onGhost, ghost, onAutomations, automations, automationsCount, onStore, store, onSetup, setup, onProfile, profile, onFacts, facts, onOverview, overview, onPage, page }) {
  return (
    <nav className="bottom-nav" aria-label="Business navigation">
      <div className="bottom-nav-tabs">
        {onOverview && <NavButton icon="📊" label="Overview" active={overview} onClick={onOverview} />}
        {onVisitors && <NavButton icon="👀" label="Visitors" active={visitors} onClick={onVisitors} />}
        {onPage && <NavButton icon="🧱" label="Page" active={page} onClick={onPage} />}
        {onSetup && <NavButton icon="🏠" label="Setup" active={setup} onClick={onSetup} />}
        {onProfile && <NavButton icon="📝" label="Profile" active={profile} onClick={onProfile} />}
        {sections.map((s) => (
          <NavButton
            key={s.key}
            icon={s.icon}
            label={s.label}
            active={!adding && s.key === activeKey}
            onClick={() => onSelect(s.key)}
          />
        ))}
        {onCalendar && <NavButton icon="📅" label="Calendar" active={calendar} onClick={onCalendar} />}
        {onFacts && <NavButton icon="💬" label="Questions" active={facts} onClick={onFacts} />}
        {onApps && <NavButton icon="🧩" label="Tools" active={apps} onClick={onApps} />}
        {onPlatform && <NavButton icon="▣" label="Platform" active={platform} onClick={onPlatform} />}
        {onStore && <NavButton icon="🏪" label="Store" active={store} onClick={onStore} />}
        {onGhost && <NavButton icon="👻" label="My Ghost" active={ghost} onClick={onGhost} />}
        {onAutomations && (
          <NavButton
            icon="⚡"
            label="Automations"
            active={automations}
            onClick={onAutomations}
            count={automationsCount}
            ariaLabel={automationsCount > 0 ? `Automations, ${automationsCount} assigned` : 'Automations'}
          />
        )}
      </div>
      {onAdd && <NavButton icon="＋" label="Add" className="bottom-nav-add" active={adding} onClick={onAdd} ariaLabel="Add a section" />}
    </nav>
  )
}
