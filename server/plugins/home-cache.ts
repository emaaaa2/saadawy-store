// Saves the home page after it is built, when server/middleware/home-cache.ts asked for it.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    const match = event.context.homeCache as ReturnType<typeof homeCacheKey> | undefined
    if (!match) return
    if (response.statusCode && response.statusCode !== 200) return
    if (typeof response.body !== 'string') return
    writeHomeCache(match.key, match.variant, response.body)
  })
})
