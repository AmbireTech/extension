import FUNDING_ACCOUNTS from 'constants/fundingAccounts'
import {
  buildTokenBalanceReport,
  fetchE2eBalances,
  formatTokenBalanceReport,
  publishBalanceReportsToGitHub,
  RelayerTokenBalance,
  TokenBalanceReport
} from 'utils/e2eBalance'

import { expect, test } from '@playwright/test'

// The relayer checks the funding addresses against a predefined set of tokens
// and minimum balances, and returns the current balance of each one. This lets us
// verify the e2e funding accounts without booting up the extension. A token below
// its minimum fails the run.
//
// Minimum required per token, as set on the relayer (checked on 2026-11-20).
// The relayer config is the source of truth, this is only a snapshot for reference.
//
// | Account             | Token         | Minimum required |
// | ------------------- | ------------- | ---------------- |
// | Basic Account       | Gas Tank      | 1.0              |
// | Basic Account       | base WALLET   | 1.0              |
// | Basic Account       | base USDC     | 2.0              |
// | Basic Account       | optimism USDC | 2.0              |
// | Basic Account       | optimism ETH  | 0.000025         |
// | Smart Account       | Gas Tank      | 1.0              |
// | Smart Account       | base WALLET   | 1.0              |
// | Smart Account       | base USDC     | 2.0              |
// | Smart Account       | optimism USDC | 2.0              |
// | Smart Account       | optimism DAI  | 1.0              |
// | Ledger SA e2e tests | Gas Tank      | 0.5              |
// | Ledger SA e2e tests | base USDC     | 2.0              |

const RELAYER_RETRY_INTERVALS_MS = [2 * 1000, 5 * 1000, 10 * 1000]
const RELAYER_RETRY_TIMEOUT_MS = 60 * 1000

const formatReportList = (accountTitle: string, reports: TokenBalanceReport[]) =>
  reports.map((report) => formatTokenBalanceReport(accountTitle, report)).join('\n')

const getVerdict = (accountName: string, insufficientTokens: TokenBalanceReport[]) => {
  if (insufficientTokens.length) {
    return `${accountName} has ${insufficientTokens.length} token(s) below the minimum required`
  }

  return `${accountName} has enough funds at the moment`
}

test.describe('Tokens balance check', { tag: '@balanceCheck' }, () => {
  // Retrying the whole test doesn't help when the funds are insufficient.
  // Only the relayer request is worth retrying and that is done inside the test.
  test.describe.configure({ retries: 0 })

  for (const { name, address } of FUNDING_ACCOUNTS) {
    test(`${name} - check balance of test tokens`, async () => {
      const accountTitle = `${name} (${address})`

      let balances: RelayerTokenBalance[] = []
      await test.step('Get the current balances from the relayer', async () => {
        await expect(async () => {
          balances = await fetchE2eBalances(address)
        }).toPass({ intervals: RELAYER_RETRY_INTERVALS_MS, timeout: RELAYER_RETRY_TIMEOUT_MS })
      })

      const reports = balances.map(buildTokenBalanceReport)
      const insufficientTokens = reports.filter(({ status }) => status === 'insufficient')

      publishBalanceReportsToGitHub(accountTitle, reports)

      // The step title is the verdict shown in the HTML report. The failure is thrown instead of
      // asserted with `expect`, because the report lists every `expect` as a step named after
      // its message, so a passing run would show "below the minimum required"
      await test.step(getVerdict(name, insufficientTokens), async () => {
        if (!insufficientTokens.length) return

        const error = formatReportList(accountTitle, insufficientTokens)
        console.error(error)
        throw new Error(error)
      })
    })
  }
})
