/**
 * Page layout API — the owner's public page as an ordered list of modules.
 *
 *   GET  /api/business/layout
 *   PUT  /api/business/layout               { modules: [{ key, enabled?, sort_order?, settings? }] }
 *   PUT  /api/business/layout/order         { order: [keys] }
 *   POST /api/business/layout/:key/enable | /disable
 *
 * Every call returns { slug, entity_type, source: 'default'|'custom', modules: [...] }
 * where a module is { key, label, description, editor, source_tables, enabled,
 * sort_order, settings, configured, admin_only, locked }. Errors are { error, code }.
 *
 * Until the SQL is applied the API answers 503 { code: 'layout_unavailable' }.
 * That (and 404/405/501) means "not enabled yet", not "broken": callers get
 * { available: false } from fetchLayout and everything else keeps working.
 */

import { api } from './apiClient'
import { endpoints } from './endpoints'
import { isLayoutUnavailable, normalizeLayout } from './layoutModel'

export { isLayoutUnavailable, normalizeLayout, moveKey, recommendedFromLayout } from './layoutModel'

/** @returns {Promise<{available: boolean, layout?: ReturnType<typeof normalizeLayout>}>} */
export async function fetchLayout() {
  try {
    return { available: true, layout: normalizeLayout(await api.get(endpoints.layout.get())) }
  } catch (error) {
    if (isLayoutUnavailable(error)) return { available: false }
    throw error
  }
}

const done = async (promise) => normalizeLayout(await promise)

export const saveLayoutOrder = (order) => done(api.put(endpoints.layout.order(), { order }))
export const enableLayoutModule = (key) => done(api.post(endpoints.layout.enable(key), {}))
export const disableLayoutModule = (key) => done(api.post(endpoints.layout.disable(key), {}))
export const saveLayoutModules = (modules) => done(api.put(endpoints.layout.save(), { modules }))

