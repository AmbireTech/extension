import { BrowserContext, Route } from '@playwright/test'

import { mockJsonRoute } from './routeMock'

const SCAMCHECKER_BASE_URL = 'https://cena.ambire.com/api/v3/scamchecker'
const LIST_VERSION = 1

/**
 * A host that no test opens. The app counts a list as loaded only when it has at least one
 * entry, and an empty list makes every site end as "couldn't check", so a list with no scam
 * sites still needs one.
 */
const PLACEHOLDER_DOMAIN = 'e2e-scam-list-placeholder.example'

/** The sites and addresses the app should treat as scams. Everything else is safe. */
export type ScamList = {
  domains?: string[]
  addresses?: string[]
}

/** Answers every request the app sends to the scam list service, for tests that need control over the response. */
export type ScamListRouteHandler = (route: Route) => Promise<void>

/**
 * Serves the scam list from the test, so no run depends on the live list. The list changes with
 * every scam that gets reported, and a site that a test opens could end up on it. Pass a route
 * handler instead of a list to answer the requests yourself, such as with an error.
 */
export const mockScamList = async (
  context: BrowserContext,
  scamList: ScamList | ScamListRouteHandler = {}
) => {
  if (typeof scamList === 'function') {
    await context.route(`${SCAMCHECKER_BASE_URL}/**`, scamList)
    return
  }

  const { domains = [], addresses = [] } = scamList
  // `*` also matches the query, e.g. the balance hint that the app adds to its cena requests once
  // the account is loaded. Without it, the request goes to the live list
  await mockJsonRoute(context, `${SCAMCHECKER_BASE_URL}/data*`, {
    version: LIST_VERSION,
    domains: [PLACEHOLDER_DOMAIN, ...domains],
    addresses
  })
  await mockJsonRoute(context, `${SCAMCHECKER_BASE_URL}/get_update*`, {
    toVersion: LIST_VERSION,
    domains: [],
    addresses: []
  })
}
