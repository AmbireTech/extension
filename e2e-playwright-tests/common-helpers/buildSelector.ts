export const buildSelector = (testId: string, index?: number) =>
  `[data-testid="${testId}${index !== undefined ? `-${index}` : ''}"]`
