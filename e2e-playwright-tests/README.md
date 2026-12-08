# E2E Playwright Tests

This repository contains **end-to-end (E2E) tests** for the Ambire application, implemented using [Playwright](https://playwright.dev/) and [TypeScript](https://www.typescriptlang.org/).

## 📁 Structure

```
e2e-playwright/
├── common/           # Locators and other utilities
├── common-helpers/   # Local Storage
├── config/           # Environment configuration
├── constatns/        # Data
├── fixtures/         # Test fixture data (e.g., JSON files)
├── pages/            # Page Object Model (POM) files
├── tests/            # Test cases
├── node_modules/     # Dependencies
├── package.json      # Dependencies and scripts
├── package-lock.json
└── README.md         # This file
```

## 🛠️ Installation


# Navigate to the folder
```bash
cd e2e-playwright
```
# Install dependencies
```bash
npm install
```
# Install Playwright browser binaries
```bash
npx playwright install
```
# Install VSC extensions
- Playwright Test for VS Code
- Playwright Test Runner

## ▶️ Running Tests

```bash
# Run all tests
npx playwright test

# Run in headed mode (visible browser)
npx playwright test --headed

# Run a specific test file
npx playwright test tests/example.spec.ts
```

### Test groups and why some run one at a time

CI (`.github/workflows/e2e-playwright-tests.yml`) runs each group below in its own job.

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

## 🔐 Running the Ledger tests locally (Speculos emulator)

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
  `IS_TESTING=true` is required (CI sets it too): it makes the background wait for the
  `isE2EStorageSet` flag before initializing the controllers, so the storage the tests write
  is actually picked up, and it stops the get-started tab from opening on install. Without it
  tests land on "Set extension password".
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

## 📊 Test Report

After running tests, an HTML report is generated:

```bash
npx playwright show-report
```

On CI, the run summary lists the jobs that did not pass and the names of the failed tests. When a run on `v2` fails, the merged PR gets a comment with the same list.

The weekly pass rate of `v2` runs (review it once a month). A cancelled run counts as failed, because a run on `v2` is cancelled only by a timeout or by hand:

```bash
gh run list --workflow e2e-playwright-tests.yml --branch v2 --event push \
  --created ">=$(date -v-7d +%F 2>/dev/null || date -d '7 days ago' +%F)" --limit 200 --json conclusion \
  --jq '[.[] | select(.conclusion != "")] | "\(map(select(.conclusion == "success")) | length) of \(length) runs passed"'
```

## 🧪 Debug Mode

To debug:

```bash
npx playwright test --debug
```

## ✅ Recommendations

- The structure uses the Page Object Model (POM) for better modularity and maintainability.
- Run tests locally before committing.
- Reports can be integrated into CI/CD environments for visibility.

## TODO: Improve README.md
