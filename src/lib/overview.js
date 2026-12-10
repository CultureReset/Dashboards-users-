// Overview numbers, computed only from data the dashboard has already
// fetched (the public listing, the swept tables, the page layout). Nothing
// here calls the API.

const has = (v) => v !== null && v !== undefined && String(v).trim() !== ''
const rowsOf = (v) => (Array.isArray(v) ? v.length : 0)

/**
 * @param {{ entity?: object|null, merged?: object, sections?: object[], layout?: object|null }} input
 * @returns {{ percent: number, checks: {id,label,done,target,hint}[], modules: {enabled:number,configured:number,total:number}|null, sectionsWithData: number, hints: object[] }}
 */
export function computeOverview({ entity, merged = {}, sections = [], layout = null }) {
  const e = entity || {}
  const checks = []
  // Public-listing fields only count when we have the listing; a hidden new
  // listing has none, so profile checks point the owner at Profile instead.
  const profileChecks = [
    ['name', 'Business name', has(e.name)],
    ['about', 'About / description', has(e.description) || has(e.about) || has(e.short_description) || has(e.tagline)],
    ['phone', 'Phone number', has(e.phone)],
    ['website', 'Website', has(e.website) || has(e.website_url)],
    ['address', 'Address', has(e.address) || has(e.address_line1) || has(e.address_line_1) || has(e.street_address) || has(e.city)],
  ]
  for (const [id, label, done] of profileChecks) {
    checks.push({ id, label, done, target: 'profile', hint: `Add your ${label.toLowerCase()} in Profile.` })
  }
  checks.push({
    id: 'hours', label: 'Opening hours', done: rowsOf(merged.hours) > 0, target: 'hours',
    hint: 'Set your weekly hours so guests know when you are open.',
  })
  checks.push({
    id: 'photos', label: 'Photos', done: rowsOf(merged.photos) > 0, target: 'photos',
    hint: 'Add at least one photo; pages with photos get more attention.',
  })

  let modules = null
  if (layout?.modules?.length) {
    const on = layout.modules.filter((m) => m.enabled && !m.admin_only)
    const configured = on.filter((m) => m.configured)
    modules = { enabled: on.length, configured: configured.length, total: layout.modules.filter((m) => !m.admin_only).length }
    // Each enabled-but-not-configured module is a to-do and counts against completeness.
    for (const m of on) {
      checks.push({
        id: `module:${m.key}`, label: m.label, done: m.configured, target: 'page',
        hint: `${m.label} is on your page but not set up yet.`,
      })
    }
  }

  const done = checks.filter((c) => c.done).length
  const percent = checks.length ? Math.round((done / checks.length) * 100) : 0
  const sectionsWithData = sections.filter((s) => !s.empty).length
  const hints = checks.filter((c) => !c.done)
  return { percent, checks, modules, sectionsWithData, hints }
}
