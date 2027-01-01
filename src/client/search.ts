import type { CatalogEntry } from './types.ts'

/** `dsh plugin --profile web add github:owner/repo` -> `github:owner/repo`.
 * The full command stays on the title tooltip and is what Copy writes. */
export function shortSpec(install: string): string {
  const marker = ' add '
  const index = install.indexOf(marker)
  return index === -1 ? install : install.slice(index + marker.length)
}

// The caller trims and lowercases the query once per filter pass.
export function matchesQuery(entry: CatalogEntry, q: string): boolean {
  if (q === '') return true
  const haystack = [entry.name, entry.summary, entry.publisher ?? '', ...entry.categories]
    .join('\u0000')
    .toLowerCase()
  if (haystack.includes(q)) return true

  // Match identifiers and tags as whole terms to avoid broadening partial searches.
  return [entry.id, shortSpec(entry.install), ...(entry.searchTerms ?? [])]
    .some(term => term.toLowerCase() === q)
}
