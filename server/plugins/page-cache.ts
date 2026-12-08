// Saves a page after it is built, when server/middleware/page-cache.ts asked for it.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    const match = event.context.pageCache as ReturnType<typeof pageCacheKey> | undefined
    if (!match) return
    if (response.statusCode && response.statusCode !== 200) return
    if (typeof response.body !== 'string') return
    writePageCache(match.key, match.variant, response.body)
  })
})
