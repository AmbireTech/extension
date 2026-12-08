# E2E tests of the browser extension

Read the root `AGENTS.md` first. This file covers only what is specific to the Playwright tests of
the extension. `e2e-mobile-tests/` is a separate Mobilewright project and this file does not apply
to it.

Read the file for your task before you start:

- Write or change a test: `docs/writing-tests.md`
- Fix a failing or flaky test: `docs/debugging-failures.md`
- Set up the machine or the Ledger emulator: `README.md`

## What a test is for

A test is worth its CI time only if it fails on a bug that a user can hit. The worst bugs here
lose funds, make the user sign something other than what the screen shows, or leak secrets. A test
that only proves that a screen renders, or that repeats a unit test, costs minutes and catches
nothing.

The team must trust a red run. If people can say "it's just flaky" and merge, the suite is worth
nothing. Every rule below protects that trust:

- **Every check can fail.** Check with web-first `expect(locator)` matchers. `isVisible()`,
  `count()` and `innerText()` return a value; they check nothing until an `expect` reads it.
  `BasePage.isVisible` is not an assertion.
- **Act as a user.** Click and type what a user clicks and types, and check what the user sees. Do
  not call controller methods or write storage to reach a state in the middle of a test. The only
  exception is the storage that `pages.initWithStorage` writes before the wallet opens.
- **Wait for a state, never for time.** No `waitForTimeout`, `setTimeout` or `sleep`. Wait for a
  locator, a URL, a response or an event. If no such state exists, keep the wait and write a
  comment with the reason.
- **No new timeout overrides.** The defaults in `playwright.config.ts` are already long. A longer
  timeout needs a comment with the real reason, such as a block confirmation on a live network.
- **No retries, skips or swallowed errors.** Only `@tx` tests retry, because live networks fail.
  Never wrap a step in `.catch(() => {})`, `try` without a rethrow, or `test.skip` to make a run
  green.
- **Add to an existing test first.** Starting the extension and reaching a state is the slow part
  of every test. When a test already reaches the state you need, add your check to it. Write a new
  test only for a new journey or a new state.

## How the suite works

- **Launch.** `common-helpers/bootstrap.ts` starts Chromium with the built extension from
  `build/webkit-prod`, in a persistent context. Playwright's own `page` and `context` fixtures are
  not the extension: use the `pages` fixture from `fixtures/pageObjects.ts`.
- **Test build.** The extension must be built with `IS_TESTING=true`. The background then waits for
  the storage that the test writes (`isE2EStorageSet`) before it starts the controllers, and the
  Get started tab does not open on install. Without it, tests stop on "Set extension password".
- **Wallet state.** `pages.initWithStorage(baParams)` writes the accounts and the keystore into
  `chrome.storage.local` and unlocks the wallet. `baParams` is a Basic Account (an EOA), `saParams`
  a Smart Account, and `ledgerBaParams` / `ledgerSaParams` the same accounts on the Ledger
  emulator. `pages.initWithoutStorage()` starts on Get started, for onboarding tests. The values come
  from the repo-root `.env` locally and from the GitHub `testing` environment in CI
  (`constants/env.ts`).
- **Where things are.** Page objects are in `pages/` and are reached as `pages.<name>`
  (`pages/utils/page_instances.ts`). Flows that several specs share are in `flows/`. Test IDs are in
  `constants/selectors.ts`, tokens and networks in `constants/tokens.ts`.
- **New windows.** Sign screens and dApp requests open in their own window
  (`utils/requestWindow.ts`). `pages/stubDappPage.ts` is a dApp that the test serves itself, on an
  origin that the wallet's site check already trusts.
- **Transactions.** Tests use the broadcast mock (`utils/broadcastMock.ts`) unless they are about
  broadcasting. The flows take `broadcast: 'mocked' | 'real'`, and `'mocked'` is the default. The
  mock confirms the transaction, so Activity shows it as confirmed. It fails the test on any
  request that looks like a broadcast it does not know, so a mocked test cannot spend funds. Never
  let such a request through: teach the mock the new path.
- **Real funds.** `@tx` tests send real transactions on Base and Optimism from a few shared test
  accounts, and every run pays the fees. Keep them few: one real broadcast per account type and
  flow. Send funds to our own test accounts, and above `MAX_TEST_FEE_USD` the test switches to the
  mock.

## Sheets on web have a hidden copy

TrueSheet measures the height of a sheet on web from a hidden copy of its content, in
`[data-truesheet-measure]`. Our patch removes `data-testid` and `id` from the copy, but the copy
keeps the same text.

- `getByTestId` finds only the real sheet.
- `getByRole` skips the copy, as it is `aria-hidden`.
- A text or XPath locator inside a sheet finds two elements and fails in strict mode. Add
  `.filter({ visible: true })`, or scope it inside a test ID first.

This is expected. Don't change the TrueSheet patch to fix a locator. The copy is how the library
sizes sheets, and a change there changes how every modal behaves.

## Tags and CI jobs

Every `test.describe` has a feature tag, such as `@transfer`, with a script of the same name in
`package.json`. The tags below also decide the CI job (`.github/workflows/e2e-playwright-tests.yml`):

| Tag                                                                       | Script            | CI job                                             | Why                                                             |
| ------------------------------------------------------------------------- | ----------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| none of the below                                                         | `test:all:non-hw` | `non-hw`, 5 shards in parallel                     | Mocked broadcasts, so tests can run side by side                |
| `@tx` and `@txBasicAccount`, `@txSmartAccount` or `@txLedgerSmartAccount` | `test:tx:*`       | `tx-*`, one test at a time, queued across all runs | Tests that send from the same account would clash on the nonce  |
| `@ledgerTests`                                                            | `ledger:tests`    | `ledger`, one test at a time                       | All tests press the buttons of one Speculos device              |
| `@trezorTests`                                                            | `trezor:test`     | `trezor`                                           | Trezor emulator in Docker                                       |
| `@balanceCheck`                                                           | `balance:test`    | `balance-check`, before the `tx-*` jobs            | Stops real transactions when the test accounts are low on funds |

A new test without a `@tx` or hardware tag runs in the parallel shards. It must not depend on
another test, on the order of tests or on the state that another test leaves behind.

## Commands

Run these in this folder. The extension build runs from the repo root (see `README.md`).

- Type check: `yarn type:check`
- Lint: `npx eslint <files>` from the repo root
- One file: `npx playwright test tests/transfer/transfer.spec.ts`
- One test: add `-g "<part of the test name>"`
- Watch the browser: `PLAYWRIGHT_HEADED=true`, and slow it down with `PLAYWRIGHT_SLOW_MO=<ms>`
- Look for flakiness: `--repeat-each=5`
- Open the report or a trace: `npx playwright show-report html-report`,
  `npx playwright show-trace <trace.zip>`
