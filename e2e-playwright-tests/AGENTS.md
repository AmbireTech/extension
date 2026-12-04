# E2E tests

Read the root `AGENTS.md` first - this file only covers what is specific to the Playwright e2e tests.

## Sheets on web have a hidden copy

TrueSheet measures the height of a sheet on web from a hidden copy of its content, in
`[data-truesheet-measure]`. Our patch removes `data-testid` and `id` from the copy, but the copy
keeps the same text.

- `getByTestId` finds only the real sheet.
- `getByRole` skips the copy, as it is `aria-hidden`.
- A text or XPath locator inside a sheet finds two elements and fails in strict mode. Add
  `.filter({ visible: true })`, or scope it inside a test ID first.

This is expected. Don't change the TrueSheet patch to fix a locator. The copy is how the library
sizes sheets, and a change there changes how every modal behaves.
