import { BrowserContext, Route } from '@playwright/test'

const SCAMCHECKER_BASE_URL = 'https://cena.ambire.com/api/v3/scamchecker'
const FULL_LIST_PATH = '/data'
const DELTA_PATH = '/get_update'
const HTTP_STATUS_OK = 200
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
export type ScamListRouteHandler = (route: Route) => Promise<void> | void

/** What a test can pass to serve its own scam list. Pass one of the two, not both. */
export type ScamListMockOptions = { list: ScamList } | { handler: ScamListRouteHandler }

const isScamListRequest = (url: URL) => url.href.startsWith(SCAMCHECKER_BASE_URL)

const serveList = async (route: Route, { domains = [], addresses = [] }: ScamList) => {
  const { pathname } = new URL(route.request().url())

  if (pathname.endsWith(DELTA_PATH)) {
    await route.fulfill({
      status: HTTP_STATUS_OK,
      contentType: 'application/json',
      body: JSON.stringify({ toVersion: LIST_VERSION, domains: [], addresses: [] })
    })
    return
  }

  if (!pathname.endsWith(FULL_LIST_PATH)) {
    throw new Error(`The scam list mock does not know the request to ${route.request().url()}`)
  }

  await route.fulfill({
    status: HTTP_STATUS_OK,
    contentType: 'application/json',
    body: JSON.stringify({
      version: LIST_VERSION,
      domains: [PLACEHOLDER_DOMAIN, ...domains],
      addresses
    })
  })
}

/**
 * Serves the scam list from the test, so no run depends on the live list. The list changes with
 * every scam that gets reported, and a site that a test opens could end up on it. Routes also
 * catch the requests of the extension's service worker, which downloads the list.
 */
export const startScamListMock = async (
  context: BrowserContext,
  options: ScamListMockOptions = { list: {} }
) => {
  const handleRoute: ScamListRouteHandler =
    'handler' in options ? options.handler : (route) => serveList(route, options.list)

  await context.route(isScamListRequest, handleRoute)
}
