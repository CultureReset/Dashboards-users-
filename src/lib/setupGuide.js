// Recommendations guide setup; they do not grant access or install anything.
// When the page layout API is available its modules say what this kind of
// business should have (pass recommendedFromLayout(layout) as `fromLayout`).
// The regex list below is only the fallback for when it is not.
export function recommendedTables(industry = '', fromLayout = null) {
  if (Array.isArray(fromLayout) && fromLayout.length) return fromLayout
  const common = ['entity_hours', 'entity_photos', 'offerings', 'entity_policies', 'faqs', 'announcements']
  const kind = String(industry).toLowerCase()
  if (/restaurant|food|cafe|bar|coffee/.test(kind)) return [...common, 'menu_sections', 'drink_sections', 'happy_hour_sections', 'entity_specials', 'entity_events']
  if (/activity|charter|tour|rental|lodging|hotel|condo|park/.test(kind)) return [...common, 'bookable_resources', 'pricing_items', 'activity_schedules', 'property_details', 'room_types']
  if (/artist|music|perform/.test(kind)) return [...common, 'entity_events']
  return [...common, 'service_menu', 'entity_team_members']
}

export function calendarStatus(units = []) {
  const feeds = units.flatMap(unit => unit.feeds || []).filter(feed => feed.is_active !== false)
  if (!feeds.length) return 'No feeds added'
  if (feeds.some(feed => /^error:/i.test(feed.last_sync_status || ''))) return 'A feed needs attention'
  if (feeds.some(feed => !/^ok\s*\(/i.test(feed.last_sync_status || ''))) return 'Feeds need verification'
  return `${feeds.length} feed${feeds.length === 1 ? '' : 's'} synchronized`
}
