// Serves the saved copy of a page when there is one (see server/utils/pageCache.ts).
export default defineEventHandler((event) => {
  const match = pageCacheKey(event)
  if (!match) return

  const saved = readPageCache(match.key)
  // No copy, or this request builds the new one: mark it so server/plugins/page-cache.ts saves it.
  if (!saved || saved.refresh) {
    event.context.pageCache = match
    setHeader(event, 'x-page-cache', saved ? 'REFRESH' : 'MISS')
    return
  }

  // A first-time visitor: the language picked from their browser is saved, as a built page would.
  if (!match.langFromCookie) {
    setCookie(event, 'saadawy-lang', match.variant.lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  }
  setHeader(event, 'content-type', 'text/html;charset=utf-8')
  setHeader(event, 'cache-control', 'no-cache')
  setHeader(event, 'vary', 'accept-encoding')
  setHeader(event, 'x-page-cache', 'HIT')

  // Compressed when the browser accepts it (every current browser does).
  const accepts = getHeader(event, 'accept-encoding') || ''
  if (/\bbr\b/.test(accepts)) {
    setHeader(event, 'content-encoding', 'br')
    return saved.copy.br
  }
  if (/\bgzip\b/.test(accepts)) {
    setHeader(event, 'content-encoding', 'gzip')
    return saved.copy.gzip
  }
  return saved.copy.html
})
