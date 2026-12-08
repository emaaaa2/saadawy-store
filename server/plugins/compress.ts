import { promisify } from 'node:util'
import { brotliCompress, constants as zlibConstants, gzip } from 'node:zlib'

// Sends pages and API replies compressed when the browser accepts it (every current browser does).
// Without this the server sent everything as is: the home page was ~480 KB instead of ~45 KB.
// Files under /_nuxt are compressed at build time instead (nitro.compressPublicAssets), photos are
// already compressed, and the saved home page copies are compressed once (server/utils/pageCache.ts).
const brotliAsync = promisify(brotliCompress)
const gzipAsync = promisify(gzip)

const MIN_BYTES = 1024
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml)|image\/svg\+xml)/

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', async (event, response) => {
    if (event.method === 'HEAD' || getResponseHeader(event, 'content-encoding')) return
    // Error pages are built by an inner request whose reply is read back as text: leave it as is
    // (the outer reply is compressed). Same for the inner request that fills the photo cache.
    if (event.path.startsWith('/__nuxt_error') || getHeader(event, 'x-ipx-cache-fill')) return
    const status = getResponseStatus(event)
    if (status === 204 || status === 304) return

    const accepts = getHeader(event, 'accept-encoding') || ''
    const encoding = /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : ''
    if (!encoding) return

    // Only text and plain data; streams, files and errors go out as they are.
    let text: string
    const body = response.body
    if (typeof body === 'string') {
      text = body
      if (!getResponseHeader(event, 'content-type')) setResponseHeader(event, 'content-type', 'text/html;charset=utf-8')
    } else if (body && typeof body === 'object' && (Array.isArray(body) || Object.getPrototypeOf(body) === Object.prototype)) {
      text = JSON.stringify(body)
      if (!getResponseHeader(event, 'content-type')) setResponseHeader(event, 'content-type', 'application/json')
    } else {
      return
    }

    const type = String(getResponseHeader(event, 'content-type') || '')
    if (!COMPRESSIBLE.test(type) || Buffer.byteLength(text) < MIN_BYTES) return

    try {
      response.body = encoding === 'br'
        ? await brotliAsync(text, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 } })
        : await gzipAsync(text, { level: 6 })
      setResponseHeader(event, 'content-encoding', encoding)
      appendResponseHeader(event, 'vary', 'accept-encoding')
      removeResponseHeader(event, 'content-length')
    } catch (error) {
      // Never break a reply over compression: send it as it was.
      console.error('[compress] failed', error)
      response.body = text
    }
  })
})
