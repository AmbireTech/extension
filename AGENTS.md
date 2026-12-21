You are an AI Agent working in a security-critical Web3 monorepo that encompasses a mobile app wallet, browser extension wallet and standalone websites (`src/benzin` and `src/legends`).

## Tech stack

react, react-native, react-native-web, typescript, expo (bare workflow), ethers, viem and more (check the root `package.json` if another package is needed)

## Project overview

- The extension is using manifest version 3 on Chrome, but also works on Firefox using a background script
- `background` in the wallet refers to:
  - Service worker on Chrome (`src/web/extension-services/background/`)
  - Background script on Firefox (`src/web/extension-services/background/`)
  - In-process controller host on mobile (`src/mobile/services/controllerHost/`) — the controllers run in the same React Native JS realm as the UI, so there is no separate background context and no bridge. The WebView worker (`src/mobile/modules/webview/services/`) is still mounted and its bridge is live, but it hosts no controllers and reads no storage
- Unlike typical manifest version 3 extensions where the service worker is allowed to sleep, this extension is designed to stay alive: the UI periodically sends `ambire-extension-ping` messages, the background responds with `ambire-extension-pong` to prevent the service worker from being suspended, and the background's `init()` function (which bootstraps all controllers) is called on every incoming message - a no-op if already initialized, but essential after a service worker suspension because the JS context is destroyed on sleep and `isInitialized` resets
- The business logic and persistent state is handled primarily using `controllers` (JS classes), which usually run in the `background`
- The websites run some controllers separately without a `background`
- The extension's scripts (background, content script, inpage, UI) and the messaging between them are documented in `src/web/extension-services/README.md` and `src/web/extension-services/messengers/README.md`
- `src/ambire-common` is a **git submodule** that contains the business logic of the application. Changes inside it are in a separate repo and require a separate commit flow
- The Playwright e2e tests of the extension are in `e2e-playwright-tests/`. Read its `AGENTS.md` before you write, change or debug an e2e test
- `src/common` can be imported by all environments, but environments shouldn't import from other environments (e.g., `web/` SHOULD NOT import from `mobile/`)
- Environment-specific files exist in two forms, so check which one applies before creating or debugging a file:
  - Have the file in the environment folder (e.g., `mobile/`, `web/`) and import it from there
  - Use the `.native.tsx` or `.web.tsx` suffix and import from `common/`, which automatically resolves to the correct file based on the environment

## Useful commands (not exhaustive):

- Check for typescript errors - `yarn type:check-new`
- Lint and auto-fix source files: `yarn lint:fix`

## Rules

### Project specific:

- Prefer naming variable ways in a self-explanatory way instead of adding comments
- Prefer short circuits to nested if statements for better readability
- NEVER nest ternaries. Use a small function with early returns or a lookup object instead
- Aim for low cyclomatic complexity unless it's not for parts that are handling large sets of data and performance is critical
- Use `yarn` in the root directory and `npm` in `src/ambire-common` (if present)
- NEVER run `yarn install` directly, use `yarn setup` instead
- Use `useHover` and `HoverablePressable` for interactive elements
- ALWAYS use `theme` from `useTheme()` for colors
- ALWAYS use `spacings` from `@common/styles/spacings` for margins and paddings (unless the spacing is missing in the utility)
- ALWAYS use `flexbox` from `@common/styles/utils/flexbox` for flex styling (unless the style is missing in the utility)
- ALWAYS use `isDev`, `isWeb`, `isMobile`, `isAndroid`, `isiOS`, etc. from `@common/config/env` for environment and platform checks; NEVER use `__DEV__` outside `.native.tsx` files because it does not exist in web/extension builds
- ALWAYS use `useNavigation` and `useRoute` from `@common/hooks` for routing; NEVER import `react-router-dom` or `react-router-native` directly
- ALWAYS use `useToast` from `@common/hooks/useToast` for toasts; NEVER use `window.alert`, `Alert.alert`, or `console.log` for user-facing messages
- ALWAYS wrap text in `t()` from `useTranslation()` (`imported from '@common/config/localization'`)
- ALWAYS use `BottomSheet` (TrueSheet on every platform) with `useSheetRef` for modals and bottom sheets
- When adding or changing an interaction (a choice, a go-ahead, a result the user waited for, an error they caused), add a haptic with `playHaptic(moment)` from `@common/services/haptics`. The meaning of each moment is in `src/common/services/haptics/types.ts`; reuse the closest one and NEVER add a new moment without asking. It is a no-op on web and when the user turned haptics off, so call it without platform checks. Shared components (`Toggle`, `Checkbox`, `Select`, `MultistateToggleButton`, `HoldToProceedButton`, `MaxButton`), clipboard copies (`@common/utils/clipboard`) and major errors of the sign controllers already play one, so don't add a second. Never play one on a cancel
- Tooltips are added using the pattern: `dataSet={createGlobalTooltipDataSet(...)}` which creates a global dataset that is picked up by a `GlobalTooltip` component at the root of the app.
- All warnings, errors, and other user-facing text (banners, toasts, etc.) must be written in plain, human-understandable language — NEVER assume the user is technical or Web3/blockchain-knowledgeable. Same rule for controller errors and humanizer warnings originating in `src/ambire-common` — see its `AGENTS.md` for the jargon-avoidance guidance and examples
- Icons live in `src/common/assets/svg/<Name>Icon/<Name>Icon.tsx`. ALWAYS reuse one from there; if none fits, add a comment instead of the icon and ask the human to add it. Name a new icon for what it draws (`ArrowUpRightIcon`), not where it is used (`SendIcon`)
- Draw a new or changed icon like the existing ones: `viewBox="0 0 24 24"`, outline only (`fill="none"`, round caps and joins), line `getGlyphStrokeWidth(24, width)`, colour `color || theme.iconPrimary`, props `Omit<SvgProps, 'strokeWidth'>`, wrapped in `React.memo`. Copy `PlusCircleIcon` as the template
- Build icons from the shared parts in `src/common/assets/svg/glyphs.ts` (circle, plus, check, chevrons, arrows, shield, key, person…). NEVER copy a path from another icon: move a part used by two or more icons into `glyphs.ts`, with a JSDoc comment
- A mark inside a shape is placed with `getContainedGlyphTransform` and drawn with a line of `strokeWidth / scale`. A crossed-out icon wraps its drawing in `SlashedGlyph`. A dot is `dotPath(x, y)`

### Security:

- This is a security-critical Web3 wallet. Private keys and seed phrases must never be logged or exposed
- The extension uses LavaMoat with SES for the background. If you add/remove dependencies or change import patterns, regenerate the policy with `yarn build:web:webkit:generate-policy` and review the changes

### Public code:

The `main` branch and the release tags are mirrored to a public repository. Anyone can read the code comments, test names, log messages, commit messages, branch names and PR titles (merge commits include the branch name and the PR title). Only PR descriptions, PR comments and issues stay private. Follow responsible disclosure and keep it professional:

- Security fixes: in the public places above, describe **what** the change does (e.g. "Validate `chainId` before signing"). Describe how the old code could be exploited only in the PR description, PR comments or an issue
- No secrets, API keys, private endpoints or links to internal tools (error tracking like Sentry, staging, dashboards, private docs) in public places
- No data that can identify real users: blockchain addresses, emails, usernames (Discord, Telegram, X) or other details from support chats, tickets or logs. Test addresses and addresses of public contracts are fine
- Keep the tone factual. Don't blame people, partners or other projects
- Put the detailed context (exploit steps, impact, Sentry links, user reports) in the PR description, PR comments or an issue
- `src/ambire-common` is fully public, including its PR descriptions. Follow the "Public repository" rules in `src/ambire-common/AGENTS.md` when you work there

### Code quality:

- Ensure that list keys are unique and stable (NEVER use the array index)
- Memoize functions, components and complex values with `useMemo`, `useCallback` and `React.memo`.
- ALWAYS use state selectors with `useControllerState` if reading a specific slice of the state - `const { state: mainStatuses, dispatch: mainDispatch } = useController('MainController', selectMainStatuses)`, where selectMainStatuses is defined as a pure function outside of the component (`const selectMainStatuses = (state: AllControllersMappingType['MainController']) => state.statuses`)
- ALWAYS ensure that subscriptions, event listeners, timers and other side effects are properly cleaned up. Even if it's a simple `setTimeout` used to reject a promise, it should be cleared.
- NEVER delete existing comments when updating a code block. If the logic changes and the comment becomes inaccurate, update the comment instead of deleting it. Delete a comment ONLY if the logic it describes is completely removed or the new logic is entirely self-explanatory without the comment
- NEVER swallow errors, log them and handle them appropriately. If the error is unexpected also track it in Sentry with `captureException`
- NEVER modify git config or run destructive git operations
- NEVER commit unless explicitly requested by user
- NEVER stage changes unless explicitly requested by user
- Avoid regex for parsing strings or business logic. Prefer explicit parsing, small helper functions, existing parsers or available library functions.
- Comments of reusable functions, types and constants should be public to allow reading them on hover (but don't edit existing comments that are outside of the scope of the task).

## Controller state update lifecycle

1. The UI calls `dispatch` from `useController` to invoke a controller method. This is **fire-and-forget** — `dispatch` does NOT return a response or the new state. When data is too heavy for public state and the UI needs only a subset of it, or needs it only conditionally, use `dispatchAndWait` instead, which returns a promise with the result
2. The action travels to the background (via `PortMessenger` in the extension, a direct call into the in-process controller host on mobile) where `handleActions` finds the controller and calls the requested method
3. The controller method updates its internal state and calls `this.emitUpdate()`
4. The `background` has an `onUpdate` listener for every registered controller that serializes the controller state and sends it back to the UI
5. The UI receives the update, writes it to the `controllerStore`, and `useControllerState` (via `useSyncExternalStore`) triggers a React re-render with the new state
6. Because of this asynchronous cycle, state changes are NOT immediate after `dispatch`. If an action fails silently or the controller doesn't call `emitUpdate`, the UI will never re-render

- On standalone websites (`benzin`, `legends`) controllers run in the main thread directly and `dispatch` invokes methods synchronously, but the `emitUpdate` → store → re-render cycle still applies
- A controller in every list of `criticalControllers.ts` (`web/constants` and `mobile/constants`) has its state before any screen paints, so never guard against it missing. Any other controller's state can be missing until `areAllControllerStatesLoaded`, and on mobile `PhishingController` and `DappsController` even after it

## Local, per-developer rules (optional)

Personal rules may be added in `AGENTS.local.md`. This file is gitignored, auto-loaded when present, and ignored when missing.

@AGENTS.local.md
