# E2E tests of the browser extension

This file holds only two things: facts about this suite that take time to find in the code, and
the rules the team agreed on. Do not add general Playwright or testing advice. Before you add a
line, check that it is one of the two and that no other section already says it.

Read the root `AGENTS.md` first. `e2e-mobile-tests/` is a separate Mobilewright project and this
file does not apply to it. Machine setup and the Ledger emulator are in `README.md`.

## Rules

A test is worth its CI time only if it fails on a bug that a user can hit. The worst bugs here
lose funds, make the user sign something other than what the screen shows, or leak secrets.

- **Every check can fail.** `BasePage.isVisible` returns a value and is not an assertion.
- **Act as a user.** Do not call controller methods or write storage to reach a state in the
  middle of a test. The only exception is the storage that `pages.initWithStorage` writes before
  the wallet opens.
- **Wait for a state, never for time.** No `waitForTimeout`, `setTimeout` or `sleep`. If no state
  exists to wait for, keep the wait and write a comment with the reason.
- **No new timeout overrides.** The defaults in `playwright.config.ts` are already long. A longer
  timeout needs a comment with the real reason, such as a block confirmation on a live network.
- **No retries, skips or swallowed errors.** Only `@tx` tests retry
  (`mainConstants.txTestRetries`), because live networks fail. Never make a run green with
  `.catch(() => {})`, a `try` without a rethrow, `test.skip` or a weaker assertion.
- **Check our logic, not outside data.** Balances, prices, routes and token lists from live
  services change. When a test needs an exact outside value, return it with `context.route`.
  Routes also catch the requests of the extension's service worker.

## Writing a test

1. **Name the bug first.** Write in one sentence the bug that would turn the check red. When you
   cannot, push back instead of writing the test. A task that lists test cases is a starting
   point: check each case against the app and against the tests that already exist.
2. **Extend before you add.** Starting the extension and reaching a state is the slow part of every
   test. Search `tests/` and `flows/` for a test that reaches the same state with the same account
   type, and add an `expect` or a `test.step` to it. Write a new test only for a new journey, or
   when the check would break the story of the existing test. Checks that leave no state behind
   can share one session: `test.use({ sharedStorage: saParams })` with the `sharedPages` fixture
   sets the wallet up once per worker and gives each test a new tab
   (`tests/dashboard/dashboard.spec.ts`). Some state lives in the wallet and not in the tab,
   such as the network filter of the dashboard, so a test that changes it sets it back at the
   end. A test that adds accounts or networks uses `pages`. A long story across tests uses
   `test.beforeAll` (`tests/sharedState/sharedState.spec.ts`).
3. **Mock the broadcast** unless the broadcast is what the test is about. Add a `@tx` test only
   when no other `@tx` test sends the same kind of transaction from the same account type.
4. **On a sign screen**, check the recipient, the token, the amount and the fee.
5. **When an element has no test ID**, add a `testID` in the app and its constant in
   `constants/selectors.ts`. Put a new helper on the page object of the screen it acts on, not in
   the spec.
6. **Prove it.**
   - Break the condition that the test checks once, and read the failure message. It must tell a
     reader what went wrong without opening the code.
   - Run a new mocked test with `--repeat-each=<n>`, then run its whole file, to find flakiness and
     a dependency on order. Never repeat a `@tx` test, because each run sends a real transaction
     from a shared account. Never repeat a hardware test, because all its runs share one device.

## How the suite works

- **Launch.** `common-helpers/bootstrap.ts` starts Chromium with the built extension from
  `build/webkit-prod`, in a persistent context. Playwright's own `page` and `context` fixtures are
  not the extension: use the `pages` fixture from `fixtures/pageObjects.ts`.
- **Test build.** The extension must be built with `IS_TESTING=true`. The background then waits for
  the storage that the test writes (`isE2EStorageSet`) before it starts the controllers, and the
  Get started tab does not open on install. Without it, tests stop on "Set extension password".
  The build runs the real site and address checks. A route serves the scam list
  (`utils/scamListMock.ts`), with no scam sites and addresses unless a test passes its own through
  the `scamList` option of `pages.initWithStorage`.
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
  (`utils/requestWindow.ts`). `pages/stubDappPage.ts` is a dApp that the test serves itself. By
  default it runs on an origin that the wallet's site check already trusts, and `open(siteUrl)`
  runs it on any other host, such as a listed, a lookalike or a shared hosting one.
- **Transactions.** Tests use the broadcast mock (`utils/broadcastMock.ts`) unless they are about
  broadcasting. The flows take `broadcast: 'mocked' | 'real'`, and `'mocked'` is the default. The
  mock confirms the transaction, so Activity shows it as confirmed. A test about a pending
  transaction calls `holdMockedTransactions` and decides when each one confirms. The mock fails
  the test on any request that looks like a broadcast it does not know, so a mocked test cannot
  spend funds. Never let such a request through: teach the mock the new path.
- **Trezor.** Trezor Connect 10 runs its calls in Trezor Suite, and Trezor Suite Web finds devices
  only through WebUSB, so it can't reach the emulator. The Trezor test stands in for the Trezor
  Suite desktop app on `127.0.0.1:21335` (`utils/trezorSuiteDesktopStub.ts`) and passes each call to
  the TrezorConnect of the test process, which reaches the emulator through Trezor Bridge.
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

Don't change the TrueSheet patch to fix a locator, because the copy is how the library sizes every
sheet.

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

## When a test fails

- **CI report.** The `playwright-report` artifact of the run holds the merged report, with a trace
  for every failed test. Get it with `gh run download <run id> -n playwright-report -D <folder>`
  and open it with `npx playwright show-report <folder>`.
- **Background logs.** The console of the extension's service worker is printed in the test output
  with the `[service-worker]` prefix. Controller errors are there, not in the page console.

| What you see                                                     | Cause                                                                                                | What to do                                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A Ledger test stops on "Connect Ledger"                          | The build was made without `IS_LEDGER_EMULATOR=true`, or the emulator is not running                 | See the Ledger steps in `README.md`                                                 |
| A nonce error in a `@tx` test, such as "Another transaction ..." | Another run, the mobile e2e workflow or a local run sent from the same test account at the same time | Not an app bug if it passes alone. Never run `@tx` tests locally while CI runs them |
| The balance check fails                                          | A test account is low on funds                                                                       | Top up the account. It is not a test bug                                            |
| "The broadcast mock blocked ..."                                 | The app sent a transaction on a path the mock does not know, such as a new bundler or provider       | Teach `utils/broadcastMock.ts` the path. Never let it through                       |

When the app is wrong, the test did its job: fix the app, or report the bug and keep the test red.
When an outside service is down, name the service in the PR. Users hit the same outage, so the red
run is correct.

## Commands

Run these in this folder. The extension build runs from the repo root (see `README.md`).

- Type check: `yarn type:check`
- Lint: `npx eslint <files>` from the repo root
- One file: `npx playwright test tests/transfer/transfer.spec.ts`
- One test: add `-g "<part of the test name>"`
- Watch the browser: `PLAYWRIGHT_HEADED=true`, and slow it down with `PLAYWRIGHT_SLOW_MO=<ms>`
- Open the report or a trace: `npx playwright show-report html-report`,
  `npx playwright show-trace <trace.zip>`
