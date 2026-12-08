# E2E tests of the browser extension

End-to-end tests for the Ambire browser extension, written with [Playwright](https://playwright.dev/).
They load the built extension into Chromium and use it as a user would. The rules for writing and
debugging tests are in `AGENTS.md` and `docs/`, for people and AI agents alike.

The mobile app tests in `e2e-mobile-tests/` are a separate project.

## Setup

1. Install the app dependencies from the repo root: `yarn setup`.
2. Install the test dependencies and Chromium:
   ```bash
   cd e2e-playwright-tests
   yarn install --frozen-lockfile
   yarn postinstall
   yarn playwright install chromium
   ```
3. Create a `.env` in the repo root with the test account variables. `utils/env/validateEnv.ts`
   lists the required ones. Ask a teammate for the values, and never commit the file.
4. Build the extension from the repo root:
   ```bash
   IS_TESTING=true yarn build:web:webkit
   ```
   The tests load `build/webkit-prod`. `IS_TESTING=true` is required: it makes the background wait
   for the storage that the tests write, and it stops the Get started tab from opening on install.
   Without it, tests stop on "Set extension password". Build again after every app change you
   want to test.

## Running tests

Run these in `e2e-playwright-tests/`:

```bash
# One file
npx playwright test tests/transfer/transfer.spec.ts

# One test
npx playwright test tests/transfer/transfer.spec.ts -g "batch"

# Everything that runs in the parallel CI shards
yarn test:all:non-hw

# Watch the browser, slowed down
PLAYWRIGHT_HEADED=true PLAYWRIGHT_SLOW_MO=200 npx playwright test <file>

# Step through a test
npx playwright test <file> --debug

# Type check
yarn type:check
```

Each feature tag has a script in `package.json`, for example `yarn transfer` for `@transfer`.

Don't run the `@tx` tests (`yarn test:tx:*`) while CI runs them. They send real transactions from
the shared test accounts, and two senders at the same time clash on the nonce.

## Reports

A local run writes an HTML report with a trace for every failed test:

```bash
npx playwright show-report html-report
```

On CI, the run summary lists the jobs that did not pass and the names of the failed tests, and the
`playwright-report` artifact holds the merged report. When a run on `v2` fails, the merged PR gets a
comment with the same list.

The weekly pass rate of `v2` runs (review it once a month). A cancelled run counts as failed, because
a run on `v2` is cancelled only by a timeout or by hand:

```bash
gh run list --workflow e2e-playwright-tests.yml --branch v2 --event push \
  --created ">=$(date -v-7d +%F 2>/dev/null || date -d '7 days ago' +%F)" --limit 200 --json conclusion \
  --jq '[.[] | select(.conclusion != "")] | "\(map(select(.conclusion == "success")) | length) of \(length) runs passed"'
```

## CI jobs

CI (`.github/workflows/e2e-playwright-tests.yml`) runs each group below in its own job. The tags
that put a test in a group are in `AGENTS.md`.

- `test:tx:basic-account`, `test:tx:smart-account`, `test:tx:ledger-smart-account`: these are
  the only tests that send real transactions. All tests in a job send from one account, so they
  run with `--workers=1`. With two workers, the second test would meet the pending transaction of
  the first one and fail. Each job also waits in its account's queue across all runs of the
  workflow. The queue makes clashes rare, but it does not stop all of them. A branch that runs an
  older version of the workflow, the Mobilewright workflow and a local run with the shared `.env`
  can still send from the same account at the same time. The test then fails with a message that
  another transaction from the account was pending.
- `ledger:tests`: all tests share one Speculos device, so they run with `--workers=1`. Two
  workers would press the device's buttons at the same time. With `mode: 'serial'`, one failure
  skipped the rest of the file. With `--workers=1`, a failed test retries alone.
- `test:all:non-hw`: everything else, in parallel. These tests never send a real transaction.
  The ones that sign use the broadcast mock (`utils/broadcastMock.ts`).

## Running the Ledger tests locally (Speculos emulator)

The Ledger tests (`@ledgerTests`) drive a [Speculos](https://github.com/LedgerHQ/speculos)
emulator that runs in Docker. It exposes the APDU port on `9999` and the HTTP API on `5000`.

### Prerequisites

- **Docker running.**
  - **macOS:** start Docker Desktop.
  - **Linux:** make sure the daemon is running and your user can reach it. If you get
    `permission denied ... /var/run/docker.sock`, add yourself to the `docker` group once:
    ```bash
    sudo usermod -aG docker "$USER" && newgrp docker   # or log out/in
    ```
- **A built extension.** The tests load `build/webkit-prod`. From the **repo root**:
  ```bash
  IS_TESTING=true IS_LEDGER_EMULATOR=true yarn build:web:webkit
  ```
  `IS_TESTING=true` is required, as in the setup above.
  `IS_LEDGER_EMULATOR=true` is required too (CI sets it): it connects the extension to the
  emulator over HTTP instead of looking for a USB device. Without it the Ledger tests stop on
  "Connect Ledger". The build reads both from the shell first, then from `.env`.
- **A populated repo-root `.env`** containing `LEDGER_EMULATOR_SEED`, `LEDGER_EMULATOR_HTTP_URL`
  and the `LEDGER_*` account vars. The seed is a mnemonic (contains spaces), so it must be
  **quoted** in `.env` for the shell to export it correctly.

### Steps

```bash
# 1. Start the emulator. start-emulator.sh reads $LEDGER_EMULATOR_SEED from your shell, and the
#    `-v ./apps` mount is relative, so run it from the ledger-emulator/ directory.
cd e2e-playwright-tests/ledger-emulator

# export the repo-root .env into this shell
set -a; source ../../.env; set +a
./start-emulator.sh

# 2. (optional) Verify the emulator is reachable.
cd ..
yarn exec ts-node ./ledger-emulator/ledger-emulator-health-check.ts

# 3. Run the Ledger suite.
yarn ledger:tests

# 4. Stop the emulator when done (it was started with --rm, so stopping also removes it).
docker stop "$(docker ps -q --filter ancestor=speculos)"
```
