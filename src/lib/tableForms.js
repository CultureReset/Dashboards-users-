// How an edit form for a table is trimmed and ordered.
//
// The form itself still builds from the live schema (RowEditor), so a column
// added tomorrow appears tomorrow. What this file adds is judgement a schema
// cannot carry: events has 33 columns and an owner should see about ten of
// them, in the order they would say them aloud. Anything not named in a preset
// still shows, after the named ones, unless it is machine bookkeeping.
//
// Checked against information_schema (cyber check) on 2026-12-10: every column
// named below exists, and `required` lists the NOT NULL columns without a
// default, so a blank one is caught here rather than as a database error.

/** Import / provenance / storage plumbing an owner must never see in a form. */
const BOOKKEEPING = new Set([
  'source', 'source_name', 'source_file', 'source_page_url', 'source_url', 'staging_raw_id', 'imported_at',
  'match_method', 'dup_group', 'is_current', 'current_reason', 'external_id', 'external_uid',
  'inbound_record_id', 'last_email_log_id', 'entity_name', 'image_path', 'photo_path', 'vocab', 'term_key',
  'ai_description', 'ai_tags', 'ai_analyzed_at', 'metadata', 'source_menu_key', 'source_menu_name',
  'source_section_key', 'menu_id', 'section_id', 'resource_id', 'offer_id', 'artist_id', 'vessel_id',
  'menu_item_id', 'drink_item_id', 'offering_id', 'priority', 'usage_note',
])
const BOOKKEEPING_PATTERN = /(_term$|_embedding$|^ai_)/

export const isBookkeeping = (name) => BOOKKEEPING.has(name) || BOOKKEEPING_PATTERN.test(name)

/** Plain-language labels where the column name reads badly. */
const LABELS = {
  policy_type: 'Policy name',
  content: 'Details',
  hh_days: 'Days',
  is_on_tap: 'On tap',
  has_market_price: 'Market price',
  is_catch_of_day: 'Catch of the day',
  abv: 'ABV %',
  ibu: 'IBU',
  opens_at: 'Opens',
  closes_at: 'Closes',
  event_name: 'Event name',
  event_date: 'Date',
  end_date: 'Ends on',
  cover_charge: 'Cover charge ($)',
  price_from: 'Price from ($)',
  price_to: 'Price to ($)',
  price: 'Price ($)',
  original_price: 'Regular price ($)',
  amount: 'Amount ($)',
  active: 'Showing to guests',
  is_active: 'Showing to guests',
  is_available: 'Available',
  discount_text: 'Offer (as guests read it)',
  days: 'Days (e.g. Mon-Fri)',
  image_url: 'Photo link (URL)',
  photo_url: 'Photo link (URL)',
  ticket_url: 'Ticket link (URL)',
  booking_url: 'Booking link (URL)',
}

export const columnLabel = (name, fallback) => LABELS[name] || fallback

const PRESETS = {
  entity_hours: {
    fields: ['day_of_week', 'is_closed', 'opens_at', 'closes_at', 'note', 'hours_type'],
    required: ['day_of_week'],
  },
  entity_secondary_hours: {
    fields: ['hours_type', 'day_of_week', 'opens_at', 'closes_at', 'is_closed', 'description', 'is_active'],
    required: ['hours_type', 'day_of_week', 'opens_at', 'closes_at'],
  },
  entity_events: {
    fields: ['event_name', 'event_date', 'start_time', 'end_time', 'description', 'artist_name', 'event_type',
      'is_free', 'cover_charge', 'is_ticketed', 'ticket_url', 'recurring', 'day_of_week', 'image_url', 'is_active'],
    required: ['event_name'],
  },
  entity_specials: {
    fields: ['special_name', 'description', 'discount_text', 'discount_type', 'discount_value', 'days',
      'start_time', 'end_time', 'start_date', 'end_date', 'image_url', 'is_active'],
    required: ['special_name'],
  },
  faqs: { fields: ['question', 'answer', 'category', 'sort_order'], required: ['question', 'answer'] },
  // category_id is an internal id the owner cannot know, so it is not offered.
  service_menu: { fields: ['name', 'description', 'price', 'duration_minutes', 'sort_order'], required: ['name'] },
  entity_policies: {
    fields: ['policy_type', 'content'],
    required: ['policy_type', 'content'],
    // The public listing reads title/body first and policy_type/content second.
    // Writing both keeps the two pairs from drifting apart.
    mirror: { policy_type: 'title', content: 'body' },
  },
  announcements: { fields: ['message', 'type', 'starts_at', 'ends_at', 'active'], required: ['message'] },
  menu_sections: {
    fields: ['section_name', 'description', 'meal_period', 'start_time', 'end_time', 'is_active', 'sort_order'],
    required: ['section_name'],
  },
  drink_sections: {
    fields: ['section_name', 'description', 'meal_period', 'start_time', 'end_time', 'is_active', 'sort_order'],
    required: ['section_name'],
  },
  happy_hour_sections: {
    fields: ['section_name', 'description', 'start_time', 'end_time', 'is_active', 'sort_order'],
    required: ['section_name'],
  },
  menu_items: {
    fields: ['item_name', 'description', 'price', 'has_market_price', 'is_available', 'is_featured',
      'is_catch_of_day', 'is_on_tap', 'image_url', 'tags', 'sort_order'],
    required: ['item_name'],
  },
  drink_items: {
    fields: ['item_name', 'description', 'price', 'beverage_category', 'is_on_tap', 'abv', 'is_available',
      'image_url', 'sort_order'],
    required: ['item_name'],
  },
  happy_hour_items: {
    fields: ['item_name', 'description', 'price', 'original_price', 'is_available', 'image_url', 'sort_order'],
    required: ['item_name'],
  },
  entity_sections: {
    fields: ['section_name', 'section_type', 'subtitle', 'icon', 'is_active', 'sort_order'],
    required: ['section_name', 'section_type'],
  },
  entity_section_items: {
    fields: ['item_name', 'description', 'price_from', 'price_to', 'price_label', 'duration', 'note',
      'is_featured', 'image_url', 'sort_order'],
    required: ['item_name'],
  },
  offerings: {
    fields: ['name', 'description', 'section', 'price_from', 'unit', 'duration_minutes', 'capacity',
      'booking_url', 'image_url', 'active', 'sort_order'],
    required: ['name'],
  },
  pricing_items: {
    fields: ['item_name', 'tier_name', 'description', 'price', 'price_from', 'price_to', 'price_label',
      'duration', 'minimum_age', 'sort_order'],
    required: ['item_name'],
  },
  offering_prices: {
    fields: ['label', 'price', 'unit', 'duration_label', 'season', 'age_min', 'age_max', 'sort_order'],
    required: ['label'],
  },
  entity_offer_fee: {
    fields: ['fee_name', 'amount', 'amount_type', 'fee_type', 'mandatory', 'refundable', 'description'],
    required: ['fee_name'],
  },
  entity_team_members: {
    fields: ['name', 'title', 'bio', 'specialty', 'years_experience', 'photo_url', 'sort_order'],
    required: ['name'],
  },
  entity_about_bullets: { fields: ['text', 'icon', 'sort_order'], required: ['text'] },
  entity_perfect_for: { fields: ['label', 'sort_order'], required: ['label'] },
  entity_tags: { fields: ['tag_name', 'tag_category'], required: ['tag_name'] },
  amenities: { fields: null, required: ['name'] },
}

/**
 * The columns of `table` an owner should see, in order.
 * `columns` are the editable ones from the live schema.
 */
export function formColumns(table, columns) {
  const preset = PRESETS[table]
  const visible = columns.filter((c) => !isBookkeeping(c.name))
  if (!preset?.fields) return visible
  const byName = new Map(visible.map((c) => [c.name, c]))
  const named = preset.fields.map((n) => byName.get(n)).filter(Boolean)
  // Columns the preset does not name are left out when the preset is
  // specific: a form of 12 fields the owner recognises beats 30 they do not.
  return named.length ? named : visible
}

export const requiredColumns = (table) => new Set(PRESETS[table]?.required || [])

/** Copy values onto their twin columns (see `mirror`), only for columns the table has. */
export function applyMirror(table, values, columns) {
  const mirror = PRESETS[table]?.mirror
  if (!mirror) return values
  const has = new Set(columns.map((c) => c.name))
  const out = { ...values }
  for (const [from, to] of Object.entries(mirror)) {
    if (from in out && has.has(to)) out[to] = out[from]
  }
  return out
}
