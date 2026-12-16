const mainConstants = {
  inviteStorageItem: {
    status: 'VERIFIED',
    verifiedAt: 1715332416400,
    verifiedCode: 'dummy-test-code'
  },
  urls: {
    dashboard: '/tab.html#/dashboard',
    getStarted: '/tab.html#/get-started',
    accountSelect: '/tab.html#/account-select',
    requestWindow: 'request-window.html',
    // Served by the tests themselves, on an origin the dApp security check already trusts
    stubDapp: 'https://sigtool.ambire.com/e2e-stub-dapp'
  },
  chainIds: {
    ethereum: 1,
    base: 8453
  },
  dappErrorCodes: {
    userRejected: 4001,
    invalidRequest: -32600
  },
  /** The tag of the tests that may send a real transaction. They run in a queued CI job, one at a time per account. */
  txTestTag: '@tx',
  /** Retries for tests that send a real transaction. Only these may fail for reasons outside the app, like a slow RPC, bundler or swap provider, so every other test runs once. */
  txTestRetries: process.env.CI ? 2 : 0,
  addresses: {
    basicAccount: '0x048d8573402CE085A6c8f34d568eC2Ccc995196e',
    smartAccount: '0xC254b41be9582e45a2aCE62D5adD3F8092D4ea6C',
    trezorAccount1: '0x3f2329C9ADFbcCd9A84f52c906E936A42dA18CB8',
    trezorAccount2: '0x4f4F1488ACB1Ae1b46146CEfF804f591dFe660ac',
    ledgerAccount1: '0x579f87277E14f32df7FA4036D76BbfC94C325033'
  }
}

export default mainConstants
