// Explicit extension: this module is also imported by scripts/check-discovery.mjs
// under plain node, which does not do extensionless resolution.
import { TABLE_TO_API_KEY, NESTED_IN_PARENT } from './tableMap.js'
import { ARTIST_LABELS, ARTIST_ICONS } from './artistModule.js'
import { isInternal } from './sectionCatalog.js'

// Section discovery: walk the entity payload from GCR API Clean and turn
// every data domain that actually has rows into a dashboard section.
//
// This is deliberately NOT a fixed list of supported sections. Any table
// attached to the business's slug that comes back with data becomes a
// section — including tables added to the API later, with no change here.

// Where a section's rows live in a different table than its key suggests.
export const TABLE_OVERRIDES = '__tables'

// Keys that are metadata/relationships rather than a business data section.
const NOT_A_SECTION = new Set([
  TABLE_OVERRIDES,
  'id',
  'slug',
  'created_at',
  'updated_at',
  'search_vector',
  'embedding',
  'modules',
  'module_keys',
  'child_count',
  'is_hub',
  'spots_remaining',
  'hero_image_url',
  'google_places_data',
  'display_config',
  'address_descriptor',
  'google_maps_links',
  'theme',
])

// Nicer names for keys where humanizing the column name isn't quite right.
const LABEL_OVERRIDES = {
  menu_sections: 'Menu',
  drink_sections: 'Drinks',
  happy_hour_sections: 'Happy Hour',
  sections: 'Offerings',
  offerings: 'Trips & packages',
  faqs: 'FAQs',
  entity_faqs: 'FAQs',
  industry_facts: 'Details',
  secondary_hours: 'Other Hours',
  whats_included: "What's Included",
  whats_excluded: "What's Not Included",
  what_to_bring: 'What to Bring',
  structured_attributes: 'Attributes',
  nearby_landmarks: 'Nearby',
  perfect_for: 'Perfect For',
  about_bullets: 'About',
  social_posts: 'Social Posts',
  blog_posts: 'Blog',
  order_links: 'Ordering',
  stay_links: 'Booking Links',
  bookable_resources: 'Units',
  service_menu: 'Services',
  class_schedule: 'Classes',
  product_categories: 'Product Categories',
  service_categories: 'Service Categories',
  activity_options: 'Options',
  meeting_points: 'Meeting Points',
  fish_species: 'Species',
  daily_features: 'Daily Features',
  refund_policies: 'Refund Policies',
  weather_rules: 'Weather Rules',
  property_details: 'Property Details',
  property_fees: 'Property Fees',
  room_types: 'Room Types',
  activity_details: 'Activity Details',
  access_info: 'Access Info',
  loyalty_program: 'Loyalty',
  marina_details: 'Marina',
  availability_today: 'Availability Today',
  parent_amenities: 'Complex Amenities',
  spot_rules: 'Rules',
  'song-request': 'Song Request',
  'merch-store': 'Merch Store',
}

const ICONS = {
  hours: '🕒',
  secondary_hours: '🕒',
  photos: '📷',
  menu_sections: '🍽️',
  drink_sections: '🍹',
  happy_hour_sections: '🥂',
  events: '🎤',
  specials: '🏷️',
  reviews: '⭐',
  faqs: '❓',
  entity_faqs: '❓',
  policies: '📄',
  sections: '📦',
  offerings: '📦',
  team: '👥',
  tags: '🔖',
  amenities: '✨',
  fees: '💵',
  deposits: '💵',
  property_fees: '💵',
  pricing: '💵',
  products: '🛍️',
  service_menu: '🧰',
  class_schedule: '📅',
  availability: '📅',
  bookable_resources: '🛏️',
  room_types: '🛏️',
  meeting_points: '📍',
  nearby_landmarks: '📍',
  blog_posts: '📝',
  announcements: '📣',
  social_posts: '📱',
  loyalty_program: '🎁',
  industry_facts: 'ℹ️',
  'song-request': '🎧',
  'merch-store': '🛍️',
}

function humanize(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function labelFor(key) {
  return LABEL_OVERRIDES[key] || ARTIST_LABELS[key] || humanize(key)
}

export function iconFor(key) {
  return ICONS[key] || ARTIST_ICONS[key] || '📋'
}

/** Does this value represent real, displayable data? */
function hasData(value) {
  if (value === null || value === undefined) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') {
    return Object.values(value).some(
      (v) => v !== null && v !== undefined && v !== ''
    )
  }
  return false // scalars are profile fields, not sections
}

/**
 * Combine the API's entity payload with rows swept directly from the database.
 * The API version wins where both have the same key, since it arrives already
 * joined/nested (menu sections with their items, offerings with price tiers).
 */
export function mergeEntitySources(entity, tableRows = {}) {
  const merged = { ...entity }
  // The public listing merges `faqs` and `entity_faqs` into one `faqs` list.
  // A business keeps its FAQs in one of the two; when that is entity_faqs, the
  // merged copy would be edited against the wrong table (404) and show twice.
  // So the owner's entity_faqs rows become the one FAQs section, written back
  // to entity_faqs (see TABLE_OVERRIDES / section.table).
  const faqsFromEntityTable = hasData(tableRows.entity_faqs) && !hasData(tableRows.faqs)
  if (faqsFromEntityTable) {
    merged.faqs = editableRows(tableRows.entity_faqs)
    merged[TABLE_OVERRIDES] = { ...(merged[TABLE_OVERRIDES] || {}), faqs: 'entity_faqs' }
    tableRows = { ...tableRows }
    delete tableRows.entity_faqs
  }
  for (const [table, rows] of Object.entries(tableRows)) {
    if (NESTED_IN_PARENT.has(table)) continue
    // Machinery swept straight out of the database. Verified against a live
    // business: without this, Flora-Bama's dashboard opens with
    // ai_photo_index_full and ai_entity_intent_tags_full as sections.
    if (isInternal(table)) continue
    // The API renames most tables on the way out (entity_hours → hours). Check
    // the name it would have arrived under, or the swept table shows up a
    // second time as its own near-identical section.
    const apiKey = TABLE_TO_API_KEY[table]
    const key = apiKey && hasData(merged[apiKey]) ? apiKey : table
    if (hasData(merged[key])) {
      // The owner's own rows (read with the session, every id present, never
      // cached) replace the public listing's copy. The public listing is
      // cached for a couple of minutes and can omit ids, so keeping it made a
      // just-saved edit look as if it had been dropped. Where the public rows
      // carry nested `items` (menus, offerings) those are kept by id; the
      // items themselves are re-nested from the owner's item rows below.
      const current = editableRows(rows)
      if (!current.length) continue
      const publicRows = Array.isArray(merged[key]) ? merged[key] : []
      const publicById = new Map(publicRows.filter((r) => r?.id != null).map((r) => [r.id, r]))
      merged[key] = current.map((row) => {
        const pub = publicById.get(row.id)
        return pub && Array.isArray(pub.items) && !Array.isArray(row.items) ? { ...row, items: pub.items } : row
      })
      continue
    }
    merged[apiKey || table] = rows
  }
  return nestOwnItems(merged, tableRows)
}

// Section row key (as it sits in the merged payload) → [child table, how the
// child points at its parent].
const ITEM_TABLES = {
  menu_sections: 'menu_items',
  drink_sections: 'drink_items',
  happy_hour_sections: 'happy_hour_items',
  sections: 'entity_section_items',
}

/**
 * Put each section's own item rows inside it.
 *
 * The public listing nests items itself, but only for listings that are live,
 * from a cache, and without every row an owner may edit. A hidden listing (a
 * new sign-up) gets sections and no items at all, so its menu looked empty and
 * nothing could be added. The owner's own sweep has every item with its id, so
 * when it has rows for the child table those win; the public item's `tiers`
 * are kept for offerings, which the sweep does not carry.
 */
function nestOwnItems(merged, tableRows) {
  const out = merged
  for (const [parentKey, childTable] of Object.entries(ITEM_TABLES)) {
    const parents = Array.isArray(out[parentKey]) ? out[parentKey] : []
    if (!parents.length && parentKey !== 'menu_sections') continue
    const children = tableRows[childTable]
    if (!Array.isArray(children)) continue
    const bySection = new Map()
    const unsorted = []
    for (const child of children) {
      if (child?.section_id == null) {
        unsorted.push(child)
        continue
      }
      if (!bySection.has(child.section_id)) bySection.set(child.section_id, [])
      bySection.get(child.section_id).push(child)
    }
    // An item whose section_id names a section that no longer exists would
    // otherwise be invisible and uneditable; treat it as unsorted.
    const parentIds = new Set(parents.map((p) => p?.id))
    for (const [sid, items] of bySection) {
      if (!parentIds.has(sid)) { unsorted.push(...items); bySection.delete(sid) }
    }
    out[parentKey] = parents.map((parent) => {
      const publicById = new Map((parent.items || []).map((i) => [i.id, i]))
      const own = (bySection.get(parent.id) || [])
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((item) => (publicById.get(item.id)?.tiers ? { ...item, tiers: publicById.get(item.id).tiers } : item))
      return { ...parent, items: own }
    })
    // More than half of all menu items in the database have no section. The
    // public listing shows them under one synthetic "Menu" group; do the same,
    // so they can be seen, corrected and added to.
    if (unsorted.length && parentKey === 'menu_sections') {
      out[parentKey] = [
        ...out[parentKey].filter((p) => !p.synthetic),
        {
          id: 'unsorted-menu-items',
          section_name: out[parentKey].some((p) => !p.synthetic) ? 'Other items' : 'Menu',
          synthetic: true,
          items: unsorted.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
        },
      ]
    }
  }
  return out
}

/**
 * Swept rows that stand in for an id-less API list. Rows flagged
 * is_current = false are history the API filters out too.
 */
function editableRows(rows) {
  if (!Array.isArray(rows) || !rows.some((row) => row?.id != null)) return []
  return rows.filter((row) => row?.is_current !== false)
}

/**
 * Returns [{ key, label, icon, kind, data }] for every data domain this
 * business actually has. `kind` is 'list' (array of rows) or 'record'
 * (single object of fields).
 */
export function discoverSections(entity) {
  if (!entity) return []

  return Object.keys(entity)
    .filter((key) => !NOT_A_SECTION.has(key))
    .filter((key) => hasData(entity[key]))
    .map((key) => ({
      key,
      label: labelFor(key),
      icon: iconFor(key),
      kind: Array.isArray(entity[key]) ? 'list' : 'record',
      data: entity[key],
      table: entity[TABLE_OVERRIDES]?.[key] || undefined,
    }))
}
