import { BrowserContext } from '@playwright/test'

export const HTTP_STATUS_OK = 200
export const HTTP_STATUS_SERVER_ERROR = 500

/**
 * Answers every request to `url` with `json`, for the extension pages and its service worker
 * alike. `url` is a Playwright URL pattern, so `*` and `**` match parts of it.
 */
export const mockJsonRoute = (
  context: BrowserContext,
  url: string,
  json: unknown,
  status = HTTP_STATUS_OK
) => context.route(url, (route) => route.fulfill({ status, json }))
