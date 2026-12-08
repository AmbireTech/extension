# Debugging a failure

Read `../AGENTS.md` first. A red test is right until you prove otherwise. Find the cause before
you change anything, and fix the cause, not the symptom.

## 1. Get the evidence

- **CI.** The run summary lists the jobs that did not pass and the names of the failed tests. The
  `playwright-report` artifact of the run holds the merged report with a trace for every failed
  test. Get it with `gh run download <run id> -n playwright-report -D <folder>` and open it with
  `npx playwright show-report <folder>`.
- **Trace.** The trace has a DOM snapshot before and after each action, the network requests,
  and the console of the page. Find the last action that did what you expected, and look at the
  screen right after it.
- **Background.** The console of the extension's service worker is printed in the test output
  with the `[service-worker]` prefix. Controller errors are there, not in the page console.

## 2. Reproduce it

1. Build the extension with `IS_TESTING=true` (see `README.md`).
2. Run the one test: `npx playwright test <file> -g "<name>"`.
3. When it passes alone, run it with `--repeat-each=10` and then with the whole file. A test that
   fails only next to other tests depends on shared state or on order.
4. Watch it with `PLAYWRIGHT_HEADED=true` or step through it with `--debug`.

## 3. Match it to a known cause

| What you see                                                                                                      | Cause                                                                                                | What to do                                                                          |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| The wallet opens on "Set extension password"                                                                      | The build was made without `IS_TESTING=true`                                                         | Build again with it                                                                 |
| A Ledger test stops on "Connect Ledger"                                                                           | The build was made without `IS_LEDGER_EMULATOR=true`, or the emulator is not running                 | See the Ledger steps in `README.md`                                                 |
| Strict mode violation with two elements inside a sheet                                                            | The hidden copy of the sheet (see `../AGENTS.md`)                                                    | Scope the locator to a test ID, or add `.filter({ visible: true })`                 |
| "Another transaction from this account is still waiting to be confirmed", or another nonce error, in a `@tx` test | Another run, the mobile e2e workflow or a local run sent from the same test account at the same time | Not an app bug if it passes alone. Never run `@tx` tests locally while CI runs them |
| The balance check fails                                                                                           | A test account is low on funds                                                                       | Top up the account. It is not a test bug                                            |
| "The broadcast mock blocked ..."                                                                                  | The app sent a transaction on a path the mock does not know, such as a new bundler or provider       | Teach `utils/broadcastMock.ts` the path. Never let it through                       |
| A request count or a value from an outside service changed                                                        | The test depends on outside data                                                                     | Return that data with `context.route`, or check our logic instead of the value      |
| A timeout while it waits for an element                                                                           | Something earlier went wrong                                                                         | Find in the trace what the app showed instead. Do not raise the timeout             |

## 4. Fix it

- **The app is wrong:** the test did its job. Fix the app, or report the bug and keep the test red.
- **The test is wrong:** fix the step that makes a wrong assumption, such as a locator, a missing
  wait for a state, or a dependency on another test.
- **An outside service is down:** say so in the PR, with the service name. Users hit the same
  outage, so the red run is correct.

Do not make a run green with a retry, a fixed wait, a longer timeout, a `.catch`, a skip or a
weaker assertion. Each of these hides the next real bug as well. When you cannot find the cause,
report what you found and ask, instead of guessing.
