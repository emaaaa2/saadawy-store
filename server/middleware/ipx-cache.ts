import { createHash } from 'node:crypto'

// Keeps a copy on disk of every photo the image optimizer (/_ipx/) makes, so each size of each
// photo is downloaded from Supabase and converted only once; later visitors get the saved copy.
// Replaced product photos always get a new file name, so a saved copy never goes stale.
// The copies live in .data/ipx-cache (see nitro.storage in nuxt.config.ts); deleting that folder
// is safe, they are simply made again.

const PREFIX = '/_ipx/'
// Marks the inner request that makes the photo, so it goes straight to the optimizer.
const FILL_HEADER = 'x-ipx-cache-fill'

interface CachedMeta {
  type: string
  cacheControl: string | null
}

export default defineEventHandler(async (event) => {
  if (event.method !== 'GET' || !event.path.startsWith(PREFIX) || getHeader(event, FILL_HEADER)) return

  const storage = useStorage('ipx-cache')
  const key = createHash('sha1').update(event.path).digest('hex')

  try {
    const meta = await storage.getItem<CachedMeta>(`${key}.json`)
    if (meta) {
      const body = await storage.getItemRaw<Buffer>(`${key}.bin`)
      if (body) {
        setHeader(event, 'content-type', meta.type)
        if (meta.cacheControl) setHeader(event, 'cache-control', meta.cacheControl)
        setHeader(event, 'x-image-cache', 'HIT')
        return body
      }
    }
  } catch (error) {
    // A broken saved copy must never stop the photo from showing: make it again below.
    console.error('[ipx-cache] read failed', error)
  }

  const res = await useNitroApp().localFetch(event.path, { headers: { [FILL_HEADER]: '1' } })
  const body = Buffer.from(await res.arrayBuffer())
  const type = res.headers.get('content-type') ?? 'application/octet-stream'
  const cacheControl = res.headers.get('cache-control')

  setResponseStatus(event, res.status)
  setHeader(event, 'content-type', type)
  if (cacheControl) setHeader(event, 'cache-control', cacheControl)

  if (res.ok && type.startsWith('image/')) {
    setHeader(event, 'x-image-cache', 'MISS')
    try {
      await storage.setItemRaw(`${key}.bin`, body)
      await storage.setItem(`${key}.json`, { type, cacheControl } satisfies CachedMeta)
    } catch (error) {
      console.error('[ipx-cache] write failed', error)
    }
  }
  return body
})
