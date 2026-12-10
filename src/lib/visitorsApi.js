import { api } from './apiClient'
import { endpoints } from './endpoints'
import { DAY_OPTIONS, DEFAULT_DAYS, shapeSummary } from './visitors'

// The only parameter is days; the business comes from the session (apiClient
// adds the slug itself for an admin viewing a business).
/** The only request: ?days=. Throws ApiError (check .isMissingEndpoint for 404). */
export async function fetchVisitorSummary(days = DEFAULT_DAYS, options = {}) {
  const d = DAY_OPTIONS.includes(days) ? days : DEFAULT_DAYS
  return shapeSummary(await api.get(endpoints.analytics.summary(), { ...options, query: { days: d } }))
}
