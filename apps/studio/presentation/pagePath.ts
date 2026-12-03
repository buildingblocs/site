export function pagePath(slugsInnermostFirst: Array<string | null | undefined>): string {
  const parts = slugsInnermostFirst
    .map((s) => (s ?? '').replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .reverse()
  return '/' + parts.join('/')
}
