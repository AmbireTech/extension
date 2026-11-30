/**
 * Builds a link to a page of the network's block explorer, such as `tx/<hash>`,
 * `address/<addr>` or `token/<addr>`. Returns null when the network has no block explorer.
 */
const getExplorerLink = (explorerUrl: string | null | undefined, path: string): string | null => {
  if (!explorerUrl) return null

  const base = explorerUrl.endsWith('/') ? explorerUrl.slice(0, -1) : explorerUrl
  const relativePath = path.startsWith('/') ? path.slice(1) : path

  return `${base}/${relativePath}`
}

export default getExplorerLink
