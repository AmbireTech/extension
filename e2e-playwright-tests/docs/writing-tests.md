# Writing a test

Read `../AGENTS.md` first. This file is the order of work for a new check or a changed test.

## 1. Name the bug the check would catch

Before you write code, write down in one sentence the bug that would turn the check red, and why
a user would care. Good reasons:

- a bug happened there before, even one caught before a release
- a break there could lose funds, make the user sign something other than what the screen shows,
  or leak private data
- the journey is one that most users take, like sending, swapping or connecting a dApp

When you cannot write that sentence, the check is not worth its CI time. Say so instead of writing
it. A task or an issue that lists test cases is a starting point, not a spec: check each case
against the app, and add a step a real user takes that the list misses.

## 2. Find the test to extend

Search `tests/` and `flows/` for a test that already reaches the screen and the state you need,
with the same account type. Add your check to it when it fits the story of that test: one more
`test.step`, or one more `expect` in a step. This saves an extension start and keeps the diff short.

Write a new test only when no test reaches the state, or when the check needs a state that would
break the story of the existing test. Checks that leave no state behind can share one session with
`test.beforeAll` (see `tests/sharedState/sharedState.spec.ts`).

## 3. Choose mocked or real

- **Mocked** (the default): every test that signs but is not about the broadcast itself. The test
  still goes through the whole sign screen, and Activity shows the transaction as confirmed.
- **Real** (`@tx`): only when the broadcast is what the test is about, and only when no other `@tx`
  test already sends the same kind of transaction from the same account type. Tag it `@tx` and the
  account tag, send to one of our own test accounts, and keep the amount at the minimum.

## 4. Write it the way a user would do it

- Start from the screen a user starts from, and use the navigation they use.
- Reuse the methods of the page objects in `pages/` and the flows in `flows/`. Put a new helper on
  the page object of the screen it acts on, not in the spec. Give it a doc comment that says what
  the user does, not how the code does it.
- Locate by test ID (`getByTestId` with `constants/selectors.ts`), then by role and accessible name.
  When an element has no stable locator, add a `testID` in the app instead of a CSS chain, an
  XPath or an index. Use `.first()`, `.last()` or `.nth()` only when the order is what you check.
- Check what decides the user's next action. On a sign screen, that is the recipient, the token,
  the amount and the fee, because that is where a wrong value costs money.
- Check our logic, not outside data. Balances, prices, routes and token lists from live services
  change. Check that the app shows and uses them correctly, not their exact values. When a test
  depends on an exact outside value, return it with `context.route`. Routes also catch the requests
  of the extension's service worker.
- Name the test after the user outcome, like `sends USDC and shows it in Activity`, not after the
  code path.

## 5. Prove it before you finish

1. Run the test 5 times: `npx playwright test <file> -g "<name>" --repeat-each=5`. It must pass
   every time.
2. Run the whole file with the default workers, so you know the test does not depend on the order
   or on another test.
3. Make it fail once on purpose: break the condition it checks (change the expected value, or
   undo the fix it guards) and see the failure message. A test that you never saw fail is not
   proven. Check that the message tells a reader what went wrong without opening the code.
4. Run `yarn type:check` and lint the changed files.
5. Read your diff. Remove fixed waits, new timeouts, `console.log` lines and helpers that nothing
   uses.

When a step fails because of the app, the test did its job. Report the bug. Do not change the test
to pass on the wrong behavior.
