import { PRIVATE_KEY, SEED } from 'constants/env'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

import { findSecretInRequests } from '../../utils/secretLeakDetector'

// How long requests are collected after a secret enters the wallet. The window is fixed, because
// a condition cannot prove that no request with the secret is still to come.
const NETWORK_ACTIVITY_SETTLE_MS = 5000

test.describe('security: private key leak prevention', { tag: '@security' }, () => {
  test.setTimeout(120000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithoutStorage()
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('private key should not appear in any network request', async ({ pages }) => {
    await test.step('start monitoring requests', async () => {
      await pages.auth.monitorRequests()
    })

    await test.step('import account via private key', async () => {
      await pages.auth.importExistingAccount()
    })

    await test.step('wait for post-import network activity to settle', async () => {
      await pages.auth.page.waitForTimeout(NETWORK_ACTIVITY_SETTLE_MS)
    })

    await test.step('assert no requests were made to unknown domains', async () => {
      const { uncategorized } = pages.auth.getCategorizedRequests()
      expect(
        uncategorized,
        `Requests to unknown domains detected:\n${uncategorized.join('\n')}`
      ).toHaveLength(0)
    })

    await test.step('assert private key did not appear in any request', async () => {
      const requests = pages.auth.getRequestsWithBodies()
      const leakingRequests = findSecretInRequests(requests, PRIVATE_KEY)

      expect(
        leakingRequests,
        `Private key detected in the following requests:\n${leakingRequests.join('\n')}`
      ).toHaveLength(0)
    })
  })

  test('seed phrase should not appear in any network request', async ({ pages }) => {
    await test.step('start monitoring requests', async () => {
      await pages.auth.monitorRequests()
    })

    await test.step('import account via seed phrase', async () => {
      // The seed is also used as the passphrase, so the check below catches a passphrase leak too
      await pages.auth.importExistingAccountByRecoveryPhrase(SEED, SEED)
    })

    await test.step('wait for post-import network activity to settle', async () => {
      await pages.auth.page.waitForTimeout(NETWORK_ACTIVITY_SETTLE_MS)
    })

    await test.step('assert no requests were made to unknown domains', async () => {
      const { uncategorized } = pages.auth.getCategorizedRequests()
      expect(
        uncategorized,
        `Requests to unknown domains detected:\n${uncategorized.join('\n')}`
      ).toHaveLength(0)
    })

    await test.step('assert seed phrase did not appear in any request', async () => {
      const requests = pages.auth.getRequestsWithBodies()
      const leakingRequests = findSecretInRequests(requests, SEED)

      expect(
        leakingRequests,
        `Seed phrase detected in the following requests:\n${leakingRequests.join('\n')}`
      ).toHaveLength(0)
    })
  })

  test('generated seed phrase should not appear in any network request', async ({ pages }) => {
    let generatedSeed = ''

    await test.step('start monitoring requests', async () => {
      await pages.auth.monitorRequests()
    })

    await test.step('create new account', async () => {
      await pages.auth.createNewAccount()
    })

    // New phrases are generated in the background and never shown during onboarding,
    // so the only way to read one is the backup flow in the settings
    await test.step('read the generated seed phrase from the settings', async () => {
      await pages.recoveryPhrases.open()
      const seedId = await pages.recoveryPhrases.getFirstSeedId()
      const { phrase } = await pages.recoveryPhrases.revealSeed({ seedId })
      generatedSeed = phrase
    })

    await test.step('validate captured seed phrase', async () => {
      const wordCount = generatedSeed.trim().split(/\s+/).length
      expect(generatedSeed, 'Seed phrase should not be empty').toBeTruthy()
      expect(wordCount, `Expected 12 words, got ${wordCount}`).toBe(12)
    })

    await test.step('wait for post-creation network activity to settle', async () => {
      await pages.auth.page.waitForTimeout(NETWORK_ACTIVITY_SETTLE_MS)
    })

    await test.step('assert no requests were made to unknown domains', async () => {
      const { uncategorized } = pages.auth.getCategorizedRequests()
      expect(
        uncategorized,
        `Requests to unknown domains detected:\n${uncategorized.join('\n')}`
      ).toHaveLength(0)
    })

    await test.step('assert generated seed phrase did not appear in any request', async () => {
      const requests = pages.auth.getRequestsWithBodies()
      const leakingRequests = findSecretInRequests(requests, generatedSeed)

      expect(
        leakingRequests,
        `Generated seed phrase detected in the following requests:\n${leakingRequests.join('\n')}`
      ).toHaveLength(0)
    })
  })
})
