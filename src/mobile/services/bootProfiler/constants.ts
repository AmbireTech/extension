// Boot profiling constants. This module MUST stay dependency-free: it is imported
// by the very first line of the RN bundle (before the shims run) and by the first
// line of the WebView worker bundle, where `react-native` and `@env` are not
// resolvable.

const bootProfilingFlag = process.env.IS_BOOT_PROFILING_ENABLED

/**
 * Whether the boot profiler records anything.
 **/
export const IS_BOOT_PROFILING_ENABLED = !bootProfilingFlag
  ? false
  : bootProfilingFlag.trim().toLowerCase() === 'true'

/** The three timelines a mark can belong to. Marks are merged across them by epoch. */
export const BOOT_PROFILE_REALM = {
  rn: 'rn',
  worker: 'worker',
  native: 'native'
} as const

/**
 * Bridge message the worker uses to ship its marks to the RN side, where the whole
 * timeline is assembled and printed.
 */
export const BOOT_PROFILE_MARKS_MESSAGE = 'perf.bootMarks'

/** eventBus event the WebViewWorker re-emits the worker marks on. */
export const BOOT_PROFILE_MARKS_EVENT = 'bootProfileMarks'

/**
 * How long to wait for the worker's marks after asking for them before printing the
 * report without them, in ms.
 */
export const BOOT_PROFILE_WORKER_FLUSH_TIMEOUT = 1500

/**
 * Fallback deadline in ms. A boot that never reaches "all non-deferred controllers ready" (a stuck
 * controller, a dead dev server) is exactly the case worth profiling, so report anyway
 * once this elapses.
 */
export const BOOT_PROFILE_DEADLINE = 25000

// Marks a storage key that exists but is deliberately kept out of the init payload
// (see BOOT_SNAPSHOT_STORAGE_KEYS). Carried as the mark's note because there is no
// size to record — measuring one would cost as much as shipping it.
export const STORAGE_KEY_NOT_SNAPSHOTTED = 'not in init payload'

/**
 * Every point-in-time mark name, grouped by realm. The report keys its phase table off
 * these, so a rename here has to be mirrored in bootReport's `PHASES`.
 */
export const BOOT_MARK = {
  // --- RN realm ---
  // First line of JS the RN bundle executes.
  rnJsEntry: 'rn.js.entry',
  // shim.js done: quick-crypto installed, the ethers shims and the process/location/
  // document/window globals in place.
  rnShimsEvaluated: 'rn.shims.evaluated',
  // The entry's native-module bootstrap done: crash analytics, layout animation,
  // gesture handler, expo-asset and RN core.
  rnNativeModulesEvaluated: 'rn.nativeModules.evaluated',
  // Entry module body done, which past the bootstrap above means localization plus the
  // app's whole UI module graph has evaluated.
  rnEntryModuleEvaluated: 'rn.entryModule.evaluated',
  rnAppRender: 'rn.app.render',
  rnAppInitMounted: 'rn.appInit.mounted',
  // Synchronous MMKV dump handed to the worker so a controller hosted there can serve
  // its boot reads from memory instead of a bridge round-trip per key.
  rnStorageSnapshot: 'rn.storageSnapshot',
  // Prod only: writing the OTA-shipped worker bundle to the app sandbox.
  rnWorkerBundleMaterialized: 'rn.workerBundle.materialized',
  rnWebviewMounted: 'rn.webview.mounted',
  rnWebviewLoadStart: 'rn.webview.loadStart',
  rnWebviewLoadEnd: 'rn.webview.loadEnd',
  rnWorkerLoadedReceived: 'rn.worker.loadedReceived',
  rnInitPayloadEncoded: 'rn.initPayload.encoded',
  rnInitPayloadInjected: 'rn.initPayload.injected',
  rnWorkerReadyReceived: 'rn.worker.readyReceived',
  // Constructing the controllers in the RN realm, on the JS thread, so the spans are
  // the honest cost of building the controller graph before the first screen renders.
  rnMainCtrlConstructed: 'rn.mainCtrl.constructed',
  rnWalletStateCtrlConstructed: 'rn.walletStateCtrl.constructed',
  rnAutoLockCtrlConstructed: 'rn.autoLockCtrl.constructed',
  rnNotificationsStarted: 'rn.notifications.started',
  rnControllersReady: 'rn.controllers.ready',
  rnBootPhaseFull: 'rn.bootPhase.full',
  rnStoreCriticalReady: 'rn.store.criticalReady',
  // Every controller except the deferred ones has landed in the store. The deferred
  // ones only start loading after unlock, which may never happen, so this is where the
  // measured boot ends and the report is printed.
  rnStoreNonDeferredReady: 'rn.store.nonDeferredReady',
  rnSplashHidden: 'rn.splash.hidden',
  rnFirstPaint: 'rn.firstPaint',

  // --- WebView worker realm ---
  // Stamped by an inline script in the worker HTML, right before the bundle
  // <script> tag. Splits "WebView spawn + HTML load" from "bundle fetch + SRI
  // hash + compile", which a `file://` load reports no resource timing for.
  // Only present in a prod build with profiling switched on: the script is left out
  // of the HTML otherwise, and the dev HTML admits no inline script at all.
  workerPageBundleTagReached: 'worker.page.bundleTagReached',
  // First line of the worker bundle: the WebView has fetched and parsed it.
  workerBundleEvalStart: 'worker.bundle.evalStart',
  // Whole module graph (ambire-common, ethers, ...) evaluated.
  workerImportsEvaluated: 'worker.imports.evaluated',
  workerInitReceived: 'worker.init.received',
  workerStorageCacheSeeded: 'worker.storageCache.seeded',
  workerReady: 'worker.ready',

  // --- Native realm, from `performance.rnStartupTiming` ---
  nativeStartTime: 'native.startTime',
  nativeRuntimeInitStart: 'native.runtimeInit.start',
  nativeRuntimeInitEnd: 'native.runtimeInit.end',
  nativeBundleEvalStart: 'native.bundleEval.start',
  nativeBundleEvalEnd: 'native.bundleEval.end'
} as const

/**
 * Per-controller and per-key mark names. Kept as prefixes because the controller or
 * storage key is appended; the report groups them back into their own tables.
 */
export const BOOT_MARK_PREFIX = {
  // RN side: `toJSON()` + nested-controller pruning for the first emit.
  rnCtrlSerialize: 'rn.ctrl.serialize.',
  // Worker side: `toJSON()` + nested-controller pruning for the first emit.
  workerCtrlSerialize: 'worker.ctrl.serialize.',
  // Worker side: richJson stringify + postMessage of the first emit.
  workerCtrlEncode: 'worker.ctrl.encode.',
  // RN side: richJson parse of the first state received from the worker.
  rnCtrlDecode: 'rn.ctrl.decode.',
  // RN side: wire size of one storage key inside the init snapshot.
  rnStorageKey: 'rn.storage.key.',
  // Worker side: the first read of one storage key. Its timestamp is what says
  // whether a key is needed to construct the controllers or only later.
  workerStorageRead: 'worker.storage.read.',
  // WebView page timings (navigation + the bundle's own resource entry).
  workerPage: 'worker.page.'
} as const
