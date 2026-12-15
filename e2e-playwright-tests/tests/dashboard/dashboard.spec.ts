import { saParams } from 'constants/env'
import selectors from 'constants/selectors'
import tokens from 'constants/tokens'
import { test } from 'fixtures/pageObjects'

import { expect } from '@playwright/test'

// These tests leave no state behind, so each worker sets up the wallet once and the tests share it,
// each in a new tab. A test that changes the wallet's state, such as a hidden token or the network
// filter of the dashboard, sets it back at the end. A failed test ends its worker, so a test that
// stops halfway can't pass its state on.
test.describe('dashboard', { tag: '@dashboard' }, () => {
  test.setTimeout(60000)

  test.use({ sharedStorage: saParams })

  test('should have balance on the dashboard', async ({ sharedPages: pages }) => {
    await pages.dashboard.checkBalanceInAccount()
  })

  test('should test if expected tokens are visible on the dashboard', async ({
    sharedPages: pages
  }) => {
    await pages.dashboard.checkIfTokensExist()
  })

  test('should test if expected NFTs are visible on the dashboard', async ({
    sharedPages: pages
  }) => {
    await pages.dashboard.checkCollectibleItem()
  })

  test('Filter Tokens by token name', async ({ sharedPages: pages }) => {
    // SA should have 3 tokens containing USDC - base/optimism/polygon
    const usdcOptimism = tokens.usdc.optimism
    const usdcBase = tokens.usdc.base
    const usdcPolygon = tokens.usdc.polygon

    await test.step('search Tokens by token name - USDC', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('USDC')
    })

    await test.step('assert search result', async () => {
      await pages.dashboard.expectTokensInList([usdcOptimism, usdcBase, usdcPolygon])
    })
  })

  test('Filter Token using network dropdown', async ({ sharedPages: pages }) => {
    // SA holds WALLET, USDC and USDT on Base. Tokens worth less than $0.01 are collapsed under
    // "other tokens", so they aren't checked
    const wallet = tokens.wallet.base
    const usdc = tokens.usdc.base
    const usdt = tokens.usdt.base

    await test.step('select Base network via dropdown', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('Base')
    })

    await test.step('assert search result', async () => {
      await pages.dashboard.expectTokensInList([wallet, usdc, usdt])
    })
  })

  test('Search for non existing Token returns appropriate message', async ({
    sharedPages: pages
  }) => {
    await test.step('search for non existing Token name - Test', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('Test')
    })

    await test.step('assert no search result', async () => {
      await pages.dashboard.compareText(selectors.dashboard.noTokensText, 'No tokens match "Test".')
    })
  })

  test('Filter NFTs by Network', async ({ sharedPages: pages }) => {
    await test.step('navigate to tab NFTs', async () => {
      await pages.basePage.click(selectors.dashboard.nftTabButton)
    })

    await test.step('search NFTs by network - Ethereum', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('Ethereum')
    })

    await test.step('assert search result are visible', async () => {
      // 8 NFTs should be visible for SA
      const expectedTitles = ['Ambire Rewards']

      const collectibleTitle = pages.basePage.page.getByTestId(selectors.dashboard.nftTitle) // returns all items on page

      for (let i = 0; i < expectedTitles.length; i++) {
        await expect(collectibleTitle.nth(i)).toHaveText(expectedTitles[i])
      }
    })
  })

  test('Filter NFTs by token name', async ({ sharedPages: pages }) => {
    await test.step('navigate to tab NFTs', async () => {
      await pages.basePage.click(selectors.dashboard.nftTabButton)
    })

    await test.step('search by NFT name - Ambire Rewards', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('Ambire Rewards')
    })

    await test.step('assert search result', async () => {
      await pages.basePage.compareText(selectors.dashboard.nftTitle, 'Ambire Rewards')
    })
  })

  test('Search for non existing NFT returns appropriate message', async ({
    sharedPages: pages
  }) => {
    await test.step('navigate to tab NFTs', async () => {
      await pages.basePage.click(selectors.dashboard.nftTabButton)
    })

    await test.step('search by NFT name - Test', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('Test')
    })

    await test.step('assert no search result', async () => {
      await pages.dashboard.compareText(
        selectors.dashboard.noCollectiblesText,
        'No collectibles (NFTs) match "Test".'
      )
    })
  })

  // TODO: add tests and assertions once we have protocols on FE
  // test.skip('Search Protocol by network dropdown', async ({ pages }) => {
  //   await test.step('navigate to tab DeFi', async () => {
  //     await pages.basePage.click(selectors.dashboard.defiTabButton)
  //   })

  //   await test.step('select Base network via dropdown', async () => {
  //     await pages.dashboard.searchByNetworkDropdown('Base', 'defi')
  //   })

  // TODO: ATM there are no protocols for SA; uncomment when we have protocols
  // await test.step('assert search result', async () => {
  //   await pages.basePage.expectItemsCount(selectors.dashboard.protocolTitle, 1)
  // })
  // })

  test('Search for non existing Defi Protocol returns appropriate message', async ({
    sharedPages: pages
  }) => {
    await test.step('navigate to tab DeFi', async () => {
      await pages.basePage.click(selectors.dashboard.defiTabButton)
    })

    await test.step('search Protocol by name - Test', async () => {
      await pages.dashboard.searchByMagnifyingGlassIcon('Test')
    })

    await test.step('assert no search result', async () => {
      await pages.basePage.compareText(
        selectors.dashboard.noProtocolsText,
        'No known protocols match "Test".'
      )
    })

    await test.step('assert suggestion - open a ticket page', async () => {
      await pages.dashboard.checkOpenTicketPage()
    })
  })

  test('Hide WALLET token from dashboard; then unhide it in settings', async ({
    sharedPages: pages
  }) => {
    const wallet = tokens.wallet.base

    await test.step('open hide wallet modal', async () => {
      await pages.dashboard.click(`token-balance-${wallet.address}.${wallet.chainId}`)
      await pages.dashboard.click(selectors.dashboard.hideTokenButton)
    })

    await test.step('assert hide token modal text and confirm hide token', async () => {
      await pages.basePage.compareText(
        selectors.dashboard.hideTokenModalTitle,
        'Are you sure you want to hide this token?'
      )
      await pages.basePage.compareText(
        selectors.dashboard.hideTokenModalDescription,
        'You can always unhide it from the Settings menu > Custom assets.'
      )

      await pages.basePage.click(selectors.dashboard.yesHideItButton)

      // return to dashboard
      await pages.basePage.click(selectors.backArrowButton)
    })

    await test.step('assert WALLET token not visible on Dashboard', async () => {
      await pages.basePage.expectElementNotVisible(
        `token-balance-${wallet.address}.${wallet.chainId}`
      )
    })

    await test.step('navigate to settings > custom tokens page', async () => {
      await pages.settings.openCustomTokensPage()
    })

    await test.step('WALLET token should be visible under hidden token list', async () => {
      await pages.basePage.compareText(selectors.settings.hiddenTokenName, 'WALLET')
      await pages.basePage.compareText(selectors.settings.hiddenTokenNetwork, 'Base')
    })

    await test.step('unhide WALLET token', async () => {
      await pages.settings.unhideToken()
    })

    await test.step('navigate to Dashboard', async () => {
      await pages.dashboard.navigateToDashboard()
    })

    await test.step('assert WALLET token is visible on Dashboard', async () => {
      await pages.dashboard.expectTokensInList([wallet])
    })
  })

  test('Filter Tokens by Network', async ({ sharedPages: pages }) => {
    // SA holds WALLET, USDC and USDT on Base. Tokens worth less than $0.01 are collapsed under
    // "other tokens", so they aren't checked
    const wallet = tokens.wallet.base
    const usdc = tokens.usdc.base
    const usdt = tokens.usdt.base
    const tokensOnOtherNetworks = [tokens.usdc.optimism, tokens.usdc.polygon]

    await test.step('search Tokens by network - Base', async () => {
      await pages.dashboard.searchByNetworkOnTab('Base', 'tokens')
    })

    await test.step('assert only the tokens on Base are listed', async () => {
      await pages.dashboard.expectTokensInList([wallet, usdc, usdt])
      await pages.dashboard.expectTokensNotInList(tokensOnOtherNetworks)
    })

    await test.step('select All networks and assert the other tokens are listed again', async () => {
      await pages.dashboard.clearNetworkFilterOnTab('tokens')
      await pages.dashboard.expectTokensInList(tokensOnOtherNetworks)
    })
  })

  test('Filter NFTs using network dropdown', async ({ sharedPages: pages }) => {
    await test.step('navigate to tab NFTs', async () => {
      await pages.basePage.click(selectors.dashboard.nftTabButton)
    })

    await test.step('select Base network via dropdown', async () => {
      await pages.dashboard.searchByNetworkOnTab('Ethereum', 'collectibles')
    })

    await test.step('assert search result', async () => {
      // 8 NFTs should be visible for SA
      const expectedTitles = ['Ambire Rewards']

      const collectibleTitle = pages.basePage.page.getByTestId(selectors.dashboard.nftTitle) // returns all items on page

      for (let i = 0; i < expectedTitles.length; i++) {
        await expect(collectibleTitle.nth(i)).toHaveText(expectedTitles[i])
      }
    })

    await test.step('select All networks', async () => {
      await pages.dashboard.clearNetworkFilterOnTab('collectibles')
    })
  })
})

// Importing an account changes the accounts of the wallet, so this test starts from a new setup
test.describe('dashboard', { tag: '@dashboard' }, () => {
  test.setTimeout(60000)

  test.beforeEach(async ({ pages }) => {
    await pages.initWithStorage(saParams)
  })

  test.afterEach(async ({ context }) => {
    await context.close()
  })

  test('import whale account via ENS from Dashboard', async ({ pages }) => {
    await test.step('open add account modal from dashboard', async () => {
      await pages.basePage.click(selectors.accountSelectBtn)
      await pages.basePage.click(selectors.buttonAddAccount)
    })

    await test.step('import vitalik.eth account', async () => {
      await pages.settings.addReadOnlyAccount('vitalik.eth')
    })

    await test.step('naigate to dashboard and check view-only account', async () => {
      await pages.dashboard.navigateToDashboard()

      // assert account name
      await pages.basePage.compareText(selectors.accountSelectBtn, 'vitalik.eth')
    })
  })
})
