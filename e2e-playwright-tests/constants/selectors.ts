import { buildSelector } from '@helpers/buildSelector'

// TODO: this should be refactored; we should have single file with selector IDs
const selectors = {
  getStarted: {
    createNewAccountButton: 'create-new-account-btn',
    setUpPrivacyButton: 'set-up-privacy-btn',
    importAccountButton: 'button-import-account',
    personalizeAccountsHeader: 'personalize-accounts-header',
    confirmationMessageAmbireWallet: 'wallet-ready-to-use-text',
    checkbox: 'checkbox',
    enterPassField: 'enter-pass-field',
    repeatPassField: 'repeat-pass-field',
    createKeystorePassBtn: 'create-keystore-pass-btn',
    addMoreAccountsButton: 'add-more-accounts-btn',
    addOneMoreAddress: 'add-one-more-address',
    importExistingAccBtn: 'import-existing-account-btn',
    importMethodPrivateBtn: 'import-method-private-key',
    importMethodRecoveryPhrase: 'import-method-recovery-phrase',
    importMethodJSON: 'import-method-json-backup-file',
    importMethodWatchAddress: 'import-method-watch-an-address',
    enterSeedPhraseField: 'enter-seed-phrase-field',
    enterPrivateKeyField: 'enter-private-key-field',
    addOneMorePrivateKey: 'add-one-more-private-key',
    advancedPassPhraseSwitch: 'enable-passphrase-toggle',
    recoveryPhrasePassphraseField: 'input-passphrase',
    savePassphraseSwitch: 'save-passphrase-toggle',
    warningCheckbox: 'backup-warning-checkbox',
    addressEnsField: 'address-ens-field',
    showMoreBtn: 'show-more-btn',
    moreImportMethods: 'more-import-methods',
    viewOnlyBtnImport: 'view-only-button-import',
    importBtn: 'import-button',
    openDashboardButton: 'onboarding-completed-open-dashboard-btn',
    editFirstAccNameButton: 'edit-btn-for-edit-name-field-0', // opens the edit account name modal
    editAccountNameInputField: 'edit-name-field-0',
    saveFirstAccNameButton: 'edit-name-field-0-save-button',
    saveAndContinueBtn: 'button-proceed',
    hdPathLegerLive: 'hd-path-option-ledger-live',
    changeHDPathButton: 'change-hd-path-btn',
    hdPathConfirmButton: 'hd-path-confirm-btn',
    hdPathLegerLegacy: 'hd-path-option-ledger-legacy',
    smartAccountPicker: 'add-account-', // need add index 5
    viewOnlyInputAddressField: 'view-only-address-field-0'
  },
  dashboard: {
    dashboardGasTankBalance: 'dashboard-gas-tank-balance',
    appsButton: 'dashboard-button-explore',
    tokensTabButton: 'tab-tokens',
    noTokensText: 'no-tokens-text',
    tokenTitleText: '[data-testid^="token-balance-"]',
    nftTabButton: 'tab-nft',
    noCollectiblesText: 'no-collectibles-text',
    defiTabButton: 'tab-defi',
    noProtocolsText: 'no-protocols-text',
    defiPendingUpdateBanner: 'defi-pending-update-banner',
    suggestProtocolText: 'suggest-protocol-text',
    openTicketLink: 'open-ticket-link',
    activityTabButton: 'tab-activity',
    viewTransactionLink: 'view-transaction-link',
    sendButton: 'dashboard-button-send',
    swapAndBridgeButton: 'dashboard-button-swap-and-bridge',
    hamburgerButton: 'dashboard-hamburger-btn',
    balanceErrorIcon: 'balance-affecting-error-icon',
    portfolioErrorAlert: 'portfolio-error-alert',
    noTransactionOnActivityTab: 'no-transaction-history-text',
    transactionSendText: '(//div[contains(text(),"Send")])[2]', // TODO: change once we have id on FE
    transactionFuelGasTankText: '(//div[contains(text(),"Fuel gas tank")])',
    swapAndBridgeTransactionText: '//div[contains(text(),"Swap/Bridge")]', // TODO: change once we have id on FE
    activityTabConfirmedPill: '//div[contains(text(),"Confirmed")]',
    confirmedTransactionPill: '(//div[contains(text(),"Confirmed")])[2]', // TODO: chage once we have id on FE
    activityTransactionDetails: 'activity-transaction-details-step',
    speedUpPendingTransactionButton: 'speed-up-pending-transaction',
    cancelPendingTransactionButton: 'cancel-pending-transaction',
    activityTransactionConfirmed: 'activity-confirmed-step',
    fuelGasTankTransactionPill: '//div[contains(text(),"Fuel gas tank with")]', // TODO: chage once we have id on FE,
    grantApprovalText: '//div[contains(text(),"Approve")]', // TODO: change once we have id on FE,
    magnifyingGlassIcon: 'search-glass-icon',
    tokensNetworksDropdownButton: 'networks-dropdown-tokens',
    nftNetworkDropdownButton: 'networks-dropdown-collectibles',
    defiNetworkDropdownButton: 'networks-dropdown-defi',
    activityNetworkDropdownButton: 'networks-dropdown-activity',
    allNetworksOption: 'all-networks-option',
    tokenBalance: '[data-testid^="token-balance"]',
    // The dashboard token ID is `<address>.<chainId>`, with a suffix for Gas Tank and rewards tokens
    tokenUsdValue: (address: string, chainId: string) => `token-usd-value-${address}.${chainId}`,
    tokenUsdValues: '[data-testid^="token-usd-value-"]',
    // A DeFi app on a network, as `defi-position-<chain id>-<app name>`, and its balance in it
    defiPosition: (chainId: string, providerName: string) =>
      `defi-position-${chainId}-${providerName}`,
    defiPositions: '[data-testid^="defi-position-"]:has([data-testid="defi-position-balance"])',
    defiPositionBalance: 'defi-position-balance',
    // Only the plain tokens of the network: the Gas Tank and rewards tokens have a suffix
    networkTokenUsdValues: (chainId: string) =>
      `[data-testid^="token-usd-value-"][data-testid$=".${chainId}"]`,
    tokenBalanceDyn: (address: string, chainId: string) => `token-balance-${address}.${chainId}`,
    // The amount that the transactions waiting for a signature move
    tokenAwaitingSignature: (address: string, chainId: string) =>
      `token-awaiting-signature-${address}.${chainId}`,
    // The amount of a sent transaction that is not confirmed yet
    tokenConfirming: (address: string, chainId: string) => `token-confirming-${address}.${chainId}`,
    // Renders only once every network of the portfolio has loaded
    tokensListFooter: 'tokens-list-footer',
    networkBase: '//div[text()="Base"]',
    nftTitle: 'collection-item',
    nftsTitle: '[data-testid^="collection-item"]',
    hideTokenButton: 'hide-token-button',
    yesHideItButton: 'yes-hide-it-text',
    hideTokenModalTitle: 'hide-token-modal-title',
    hideTokenModalDescription: 'hide-token-modal-description',
    rewardsForClaimingButton: 'marketing-banner-button',
    searchInputPlaceholder: 'search-input-placeholder',
    searchInputField: 'search-input-field'
  },
  settings: {
    navAccounts: 'settings-nav-accounts',
    navRecoveryPhrases: 'settings-nav-recovery-phrases',
    navLink: (pageKey: string) => `settings-nav-${pageKey}`, // pageKey is the page's key in SETTINGS_PAGES
    createNewRecoveryPhraseButton: 'create-new-recovery-phrase',
    importAccountButton: 'import-account',
    connectHardwareWallet: 'connect-hardware-wallet',
    watchAnAddressButton: 'watch-an-address-button',
    viewOnlyImportButton: 'view-only-button-import',
    validENSDomainText: '//div[contains(text(),"Valid ENS domain")]',
    accessAccFromDashboardInfoText: '//div[contains(text(),"access your accounts")]',
    addAccountButton: 'add-account-modal',
    hiddenTokenName: 'hidden-token-name', // works for custom tokens section
    hiddenTokenNetwork: 'hidden-token-network', // works for custom tokens section
    unhideTokenButton: 'unhide-button',
    youDontHaveInfoText: 'you-dont-have-any-text', // there can be multiple on same page,
    manageAccountTreeDotsButton: 'account', // on accounts page, has multiple sam IDs,
    accountOptionsButton: (addr: string) => `account-options-${addr}`, // kebab menu on an account row, unique per address
    // Inside an account row of Settings > Accounts
    dragHandle: 'drag-handle',
    // The sheet that renames an account
    accountNameInput: 'edit-account-name',
    saveAccountNameButton: 'edit-account-name-save-button',
    subtractLoansToggle: 'borrowed-funds-setting-toggle',
    removeAccountButton: '//div[contains(text(),"Remove account")]',
    confirmRemoveAccountButton: 'confirm-remove-account-button',
    historyTransactionRow: 'submitted-transaction-summary', // one per transaction, also on the dashboard Activity tab
    historyEmptyState: 'transaction-history-empty',
    historyNetworkFilter: 'history-network-filter',
    selectMenu: 'select-menu',
    removeAccountBackupCheckbox: 'remove-account-backup-checkbox',
    confirmExtensionPassField: 'passphrase-field',
    confirmExtensionButton: 'button-submit',
    customTokens: {
      addCustomTokenButton: 'add-custom-token-button',
      addTokenModalTitle: 'add-token-modal-title-text',
      ethNetworkOption: 'option-Ethereum',
      opMainnetNetworkOption: 'option-OP-Mainnet',
      bnbNetworkOption: 'option-BNB-Chain',
      polygonNetworkOption: 'option-Polygon',
      mantleNetworkOption: 'option-Mantle',
      baseNetworkOption: 'option-Base',
      arbitrumNetworkOption: 'option-Arbitrum',
      tokenAddressField: 'token-address-field',
      customNameTokenText: 'custom-token-name', // visible after entering valid address
      confirmedPillText: 'confirmed-pill-text',
      addTokenButton: 'add-token-button',
      addedTokenSnackbar: '//div[contains(text(),"Added token")]',
      tokenRemovedSnackbar: '//div[contains(text(),"Token removed")]',
      removeCustomTokenButton: 'remove-button'
    }
  },
  privacy: {
    modeTab: (mode: 'default' | 'max' | 'custom') => `privacy-mode-tab-${mode}`,
    turnOnMaxPrivacyButton: 'privacy-turn-on-max-btn',
    maxPrivacyGotItButton: 'max-privacy-got-it-btn',
    networkConnectionButton: 'privacy-network-connection-btn',
    networkConnectionRow: (chainId: bigint | number) => `network-connection-${chainId}`,
    networkConnectionRows: '[data-testid^="network-connection-"]',
    rpcUrlInput: 'network-rpc-url-input',
    rpcAddButton: 'network-rpc-add-btn',
    rpcSaveButton: 'network-rpc-save-btn',
    // An option of the Custom tab, by the feature flag it sets
    optOutToggle: (flag: string) => `opt-out-${flag}-toggle`,
    swapProviderToggles: '[data-testid^="swap-provider-"][data-testid$="-toggle"]'
  },
  transaction: {
    feeTokensSelectDropdown: 'fee-option-select',
    feeSpeedSelectDropdown: 'fee-speed-select',
    feeSpeedSlow: 'option-slow',
    feeSpeedMedium: 'option-medium',
    feeSpeedFast: 'option-fast',
    feeSpeedApe: 'option-ape',
    feeSpeedCustom: 'option-custom',
    advancedOptionsButton: 'advanced-options-button',
    customGasMaxFeeInput: 'custom-gas-max-fee-input',
    saveCustomGasButton: 'save-custom-gas-button',
    resetCustomGasButton: 'reset-custom-gas-button',
    replacePendingButton: 'replace-pending-transaction',
    feeTokenInDollars: '//div[contains(text(), "<$") or contains(text(), "$")]',
    confirmingYourTransactionText: 'confirming-your',
    explorer: {
      txnSignedStep: 'signed-step',
      txnProgressStep: 'txn-progress-step',
      balanceChangesStep: 'balance-changes-step',
      txnConfirmedStep: 'finalized-rows',
      recepientAddressBlock: 'recipient-address-undefined'
    },
    closeSheetButton: 'bottom-sheet-close-button',
    amountField: 'amount-field',
    // The `$` before the amount field while it takes dollars
    amountFieldDollarSign: 'amount-field-dollar-sign',
    proceedBtn: 'proceed-btn',
    transactionError: '//span[contains(text(),"Error")]', // e.g. snackbar when relayer is down,
    dualChoiceModalAcceptButton: 'dual-choice-modal-primary-button',
    dualChoiceModalTitle: 'dual-choice-modal-title-text',
    previousFeeAmountText: 'previous-fee-amount',
    updatedFeeAmountText: 'updated-fee-amount',
    feeAmountUsdText: 'fee-amount-usd',
    signPassAuthField: 'signing-auth-password-field',
    signConfirmButton: 'signing-auth-confirm-button',
    bundlerWarning: 'bundler-warning',
    bundlerWarningRetryButton: 'bundler-warning-retry-button',
    // Error toasts get the test ID `error-<toast id>`
    errorToastTestIdPrefix: 'error-'
  },
  sigtool: {
    connectWalletButton: '.button-connect',
    metamaskOption: 'div[class*="wallet-button-container"] >> text=MetaMask',
    connectionSuccessfulText: '//div[contains(text(),"Connection Successful")]',
    humanMessageTextbox: '.messageInputHeader',
    signButton: '.actionContainer > button > span',
    messageSignatureTitle: '.signatureResult-title',
    rejectButton: '//div[contains(text(),"Reject")]',
    autoLoginSwitch: 'label > input[type="checkbox"] ~ div',
    signRequestForEVMText: '//div[contains(text(), "SigTool for EVM")]',
    deceptiveAppError: '//div[contains(text(),"Deceptive")]',
    deceptiveAppErrorDescription: '//div[contains(text(),"The app")]',
    signInSiweButton: '//div[contains(text(),"Sign in")]',
    error: '#error',
    dappWrapper: 'dapp-wrapper',
    sigToolIconButton: 'manage-dapp-dropdown',
    sigToolNetworkEth: '//div[contains(text(), "Ethereum")]',
    sigToolNetworkBase: '//div[contains(text(), "Base")]',
    disconnectButton: '//button[contains(text(), "Disconnect Wallet")]',
    disconnectDapp: '//div[contains(text(), "Disconnect")]'
  },
  swapAndBridge: {
    fromTokenDropdown: 'from-token-select',
    receiveTokenDropdown: 'to-token-select',
    receiveNetworkDropdown: 'to-network-select',
    selectedRoute: 'selected-route',
    unselectedRoute: 'route',
    routeStepProtocol: 'route-step-protocol',
    sushiSwapRoute: 'div:has-text("SushiSwap Aggregator")' // no route
  },
  searchInput: 'search-input',
  backArrowButton: 'back-arrow-button',
  account: 'account',
  importMethodTrezor: 'import-method-trezor',
  buttonProceedSeedPhrase: 'button-proceed-seed-phrase',
  doNotSaveSeedBtn: 'do-not-save-seed-button',
  saveAsDefaultSeedBtn: 'save-seed-button',
  getStartedBtnImport: 'get-started-button-import',
  keystoreBtnCreate: 'keystore-button-create',
  keystoreBtnContinue: 'keystore-button-continue',
  editBtnForEditNameField: 'edit-btn-for-edit-name-field',
  editFieldNameField: 'edit-name-field',
  getStartedBtnAdd: 'get-started-button-add',
  addToAddressBookButton: 'add-to-address-book-button',
  addContactFormButton: 'add-contact-form-modal',
  contactNameField: 'contact-name-field',
  contactNameText: 'contact-name-text', // TODO: selector could be more precise
  contactAddressText: 'address',
  searchContactsInput: 'search-contacts-input',
  // Inside a contact row of the Address Book
  contactOptionsButton: 'contact-options-btn',
  confirmDeleteContactButton: 'confirm-delete-contact-btn',
  // The sheet that renames a contact
  contactNameInput: 'edit-contact-name',
  saveContactNameButton: 'edit-contact-name-save-button',
  sendFormAddToAddresBook: 'send-form-add-to-address-book-button',
  formAddContactNameField: 'form-contact-name-field',
  formAddToContactsButton: 'form-add-to-contacts-button',
  buttonAddAccount: 'button-add-account',
  checkbox: 'checkbox',
  addAccount: 'add-account',
  seedPhraseInputFieldDynamic: 'seed-phrase-field',
  getStartedCreateHotWallet: 'get-started-create-hot-wallet',
  setUpWithSeedPhraseBtn: 'set-up-with-seed-phrase-btn',
  createSeedPrepareCheckboxDyn: 'create-seed-prepare-checkbox',
  reviewSeedPhraseBtn: 'review-seed-phrase-btn',
  recoveryWithSeedWordDyn: 'recovery-with-seed-word',
  seedWordNumberToBeEntered: 'seed-word-number-to-be-entered',
  seedWordPositionFieldDyn: 'seed-word-position-field',
  createSeedPhraseConfirmContinueBtn: 'create-seed-phrase-confirm-continue-btn',
  personalizeAccount: 'personalize-account',
  pinExtensionCloseBtn: 'pin-extension-close-btn',
  accountSelectBtn: 'account-select-btn',
  accountRow: (addr: string) => `account-${addr}`, // unique per address, unlike `account`
  // Every account row, in the order of the list
  accountRows: '[data-testid^="account-0x"]',
  selectSeedPhraseLength: 'select-seed-phrase-length',
  option24WordsSeedPhrase: 'option-i-have-24-word-phrase',
  selectChangeHdPath: 'select-change-hd-path',
  optionBip44LedgerLive: 'option-bip44-ledger-live',
  importExistingWallet: 'import-existing-wallet',
  optionLegacyLedgerMyEtherWalletMyCrypto: 'option-legacy-ledger-myetherwallet-mycrypto',
  getStartedButtonConnectHwWallet: 'get-started-button-connect-hw-wallet',
  selectHwOptionTrezor: 'select-hw-option-trezor',
  trezorPermissionConfirmButton: '@permissions/confirm-button',
  trezorExportAddressConfirmButton: '@export-address/confirm-button',
  trezorSuiteInfoContinueButton: 'trezor-suite-info-continue-button',
  enterCurrentPassField: 'enter-current-pass-field',
  enterNewPassField: 'enter-new-pass-field',
  repeatNewPassField: 'repeat-new-pass-field',
  changeDevicePassButton: 'change-device-pass-button',
  bottomSheet: 'bottom-sheet',
  /** The root of a sheet, which holds its content and its footer (the `bottomSheet` ID is on the content only) */
  sheetRoot: '[data-vaul-detached-wrapper]',
  devicePassSuccessModal: 'device-pass-success-modal',
  lockExtensionButton: 'lock-extension-button',
  passphraseField: 'passphrase-field',
  buttonUnlock: 'button-unlock',
  buttonUnlockBiometricsIcon: 'button-unlock-biometrics-icon',
  fullBalance: 'full-balance',
  // A toggle keeps its state in a hidden checkbox, which `getByRole` doesn't find
  toggleCheckbox: 'input[type="checkbox"]',
  tabNft: 'tab-nft',
  collectionItem: 'collection-item',
  collectiblePicture: 'collectible-picture',
  collectibleRow: 'collectible-row',
  addressBookMyWalletContactDyn: 'address-book-my-wallet-contact',
  continueAnywayCheckboxSaB: 'checkbox',
  transferButtonConfirm: 'transfer-button-confirm',
  addAccountField: 'add-account-field',
  importExistingSeedBtn: 'import-existing-seed-btn',
  createSeedBtn: 'create-seed-btn',
  importFromSavedSeed: 'import-from-saved-seed',
  nativeTokenPolygonDyn: 'token-0x0000000000000000000000000000000000000000-polygon',
  tokenSend: 'token-send',
  tokensSelect: 'tokens-select',
  queueAndSignLaterButton: 'queue-and-sign-later-button',
  deleteTxnCallDyn: 'delete-txn-call',
  feeSlow: 'option-slow',
  feeMedium: 'option-medium',
  feeFast: 'option-fast',
  feeApe: 'option-ape',
  transactionButtonReject: 'transaction-button-reject',
  totalPortfolioAmountInteger: 'total-portfolio-amount-integer',
  privateKeyWarningCheckbox1: 'private-key-warning-checkbox-1',
  privateKeyWarningCheckbox2: 'private-key-warning-checkbox-2',
  nativeTokenBaseDashboard: 'token-0x0000000000000000000000000000000000000000-8453',
  bannerButtonOpen: 'dashboard-info-banner',
  bannerButtonReject: 'banner-button-reject',
  confettiModalActionButton: 'confetti-modal-action-button',
  refreshButton: 'refresh-button',
  dashboardGasTankBalance: 'dashboard-gas-tank-balance',
  createSmartAccountGasTankModalButton: 'create-smart-account-gas-tank-modal-button',
  confirmFollowUpTxn: 'confirm-follow-up-txns-checkbox',
  USDC: 'option-0x0b2c639c533813f4aa9d7837caf62653d097ff85.usdc',
  signTransactionButton: 'transaction-button-sign',
  signAccountOpScrollView: 'sign-account-op-scroll-view',
  maxAvailableAmount: 'max-available-amount',
  // Swap & Bridge selectors
  selectRouteButton: 'select-route',
  routeLoadingTextSab: 'route-loading-text-sab',
  fromAmountInputSab: 'from-amount-input-sab',
  switchTokensTooltipSab: 'switch-tokens-condition-tooltip-sab',
  switchCurrencySab: 'switch-currency-sab',
  routePrioritySab: 'route-priority-sab',
  highPriceImpactSab: '//div[contains(text(), "Very high price impact")]', // TODO: change with ID when we add it
  highSlippageModal: '//div[contains(text(), "higher slippage")]', // TODO: change with ID when we add it
  settingsAddNetworkManually: 'add-network-manually',
  settingsAddNetworkFromChainlist: 'add-network-from-chainlist',
  removeNetworkButton: 'remove-network-btn',
  removeNetworkConfirmButton: 'remove-network-confirm-btn',
  signButton: 'sign-button',
  backButton: 'back-button',
  submitButton: 'button-submit',
  txnStatus: 'txn-status',
  batchModalGotIt: 'queue-modal-got-it-button',
  signButtonSwap: 'swap-button-sign',
  addMoreButton: 'add-more-button',
  flipIcon: 'flip-icon',
  swapSignButton: 'swap-button-sign',
  addToBatchButton: 'batch-btn',
  goDashboardButton: 'go-dashboard-button',
  txnConfirmed: 'txn-confirmed',
  maxAmountButton: 'max-amount-button',
  transactionConfirmedText: 'transaction-confirmed-text',
  closeTransactionProgressPopUpButton: '//div[contains(text(),"Close")]',
  // Top up
  modalGasTankBalance: 'gas-tank-balance',
  topUpButton: 'top-up-gas-tank-modal-button',
  closeProgressModalButton: 'track-progress-primary-button',
  // Network Management
  // TODO: change once we have IDs on FE
  disableNetworkButton: 'disable-network-btn',
  disableNetworkConfirmButton: 'disable-network-confirm-btn',
  addRPCURLButton: '//div[.//div[text()="Add RPC URL"]]//div[text()="Add"]',
  addNetworkButton: '//div[.//div[text()="Network details"]]//div[text()="Add network"]',
  connectWalletButton:
    "//div[.//span[text()='Include Testnets']]//button[normalize-space()='Connect Wallet']",
  chainlistSearchPlaceholder: 'input[placeholder*="ETH"]',
  addToMetamaskButton: '//button[contains(text(),"Add to Metamask")]',
  confirmaddNetworkOnChainlistButton: '//div[contains(text(),"Enable network")]',
  blockExplorerURL: (url: string) => `//div[contains(text(),"${url}")]`,
  networkDetailEditButton: '//div[.//div[text()="Network details"]]//div[text()="Edit"]',
  // edit network modal
  editNetworkModalTitle: '//div[text()="Edit network"]',
  editNetworkCloseButton: '[data-testid="bottom-sheet-close-button"]',
  editNetworkSaveButton: '//div[contains(text(),"Save")]',
  // the round buttons in a sheet's header row
  sheetBackButton: 'bottom-sheet-back-button',
  sheetCloseButton: 'bottom-sheet-close-button',
  networkSettingsSavedSnackbar: (networkName: string) =>
    `((//div[contains(normalize-space(), "${networkName} settings saved!")]))[4]`, // TODO: snackbar selector finding 8 elements; change once we have ID on FE
  // Sign
  dappConnectButton: 'dapp-connect-button',
  dappSecurityCheckPassed: 'dapp-security-check-passed',
  signMessageButton: 'button-sign',
  // The buttons of every request screen with the standard footer, such as switch account or add token
  actionRequestResolveButton: 'action-request-resolve-button',
  actionRequestRejectButton: 'action-request-reject-button',
  signMessageContent: 'sign-message-content', // the humanized message and its raw content
  // Copies of getVisualizationRowTestID and getVisualizationAddressTestID in the app's StructuredVisualization/helpers.ts. Keep them the same
  clearSigningRow: (label: string) =>
    `visualization-row-${label.trim().toLowerCase().split(' ').filter(Boolean).join('-')}`, // a humanized row, by its label
  clearSigningAddress: (address: string) => `visualization-address-${address.toLowerCase()}`, // a humanized address, by its full address
  rejectRequestOptionCurrent: 'reject-request-option-current',
  rejectRequestOptionAll: 'reject-request-option-all', // every waiting request of the app on screen
  transactionCallDyn: (index: number) => `recipient-address-${index}`, // one card per call on the sign transaction screen
  // Every card of a call on the sign transaction screen, to count them
  transactionCalls: '[data-testid^="recipient-address-"]',
  editApprovalButton: 'edit-approval-button',
  editApprovalAmountInput: 'edit-approval-amount-input',
  editApprovalSaveButton: 'edit-approval-save-button',
  simulationAssetsOut: 'simulation-assets-out',
  simulationAssetsIn: 'simulation-assets-in',
  // The account select in the header of the dapp connect screen
  dappConnectAccountSelect: 'account-select-toggle',
  dappConnectAccountOption: (addr: string) => `account-select-option-${addr}`,
  dappConnectShowAccount: (addr: string) => `account-select-show-${addr}`,
  dappConnectLimitToSelectedAccount: 'account-select-visible-section-action',
  dappConnectAccountSelectDone: 'account-select-done',
  dappConnectTrustButton: 'trust-dapp-button',
  // The toggle of the sign-in request that lets the app sign the user in again without asking
  siweAutoLoginToggle: 'siwe-auto-login-toggle',
  // Notifications
  networkSuccessfullyAddedSnackbar:
    '(//div[contains(normalize-space(), "Network successfully added!")])[4]', // TODO: snackbar selector finding 8 elements; change once we have ID on FE
  contactSuccessfullyAddedSnackbar:
    '(//div[contains(normalize-space(), "Contact added to Address Book")])[4]', // TODO: snackbar selector finding 8 elements; change once we have ID on FE
  importMethodLedger: 'import-method-ledger',
  keystoreMigration: {
    recoveryPhraseRow: (id: string) => `recovery-phrase-row-${id}`,
    manageRecoveryPhrase: (id: string) => `manage-recovery-phrase-${id}`,
    manageRecoveryPhraseHeader: 'manage-recovery-phrase-header',
    recoveryPhraseValue: 'recovery-phrase-value',
    recoveryPhrasePassphraseValue: 'recovery-phrase-passphrase-value',
    revealRecoveryPhraseButton: 'reveal-recovery-phrase-button',
    copyRecoveryPhraseButton: 'copy-recovery-phrase-button',
    keyOptionsButton: (addr: string, type: string) => `key-options-${addr}-${type}`,
    privateKeyValue: 'private-key-value',
    privateKeyBlurContainer: 'private-key-blur-container',
    revealPrivateKeyButton: 'reveal-private-key-button',
    copyPrivateKeyButton: 'copy-private-key-button'
  }
}

type SelectorKey = keyof typeof selectors
type Selectors = { [K in SelectorKey]?: string }

export const SELECTORS: Selectors = Object.fromEntries(
  Object.entries(selectors)
    .filter((entry): entry is [SelectorKey, string] => typeof entry[1] === 'string')
    .map(([key, value]) => [key, buildSelector(value)])
)

export default selectors
