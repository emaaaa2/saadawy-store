import type { H3Event } from 'h3'
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib'

// A ready copy of the busiest pages (home, categories, new arrivals, best sellers) for visitors
// who aren't signed in, kept for a minute, so the server doesn't build them for every visitor.
// A load test on 2026-12-08 showed the home page slowing down at ~350 visitors a minute.
//
// What makes the page differ between visitors is part of the key: language, light/dark, and
// whether the logo intro still has to play. Signed-in visitors always get a freshly built page.
// Each server copy (one per CPU core) keeps its own copies in memory.
//   server/middleware/page-cache.ts  serves a saved copy
//   server/plugins/page-cache.ts     saves the page after it is built
// The copy is also kept compressed (the home page: about 490 KB → 40 KB), so it is compressed
// once a minute instead of for every visitor.

export const PAGE_CACHE_MS = 60_000
// Copies kept per server copy; the oldest-used go first (each is ~50–500 KB plus compressed ones).
const MAX_ENTRIES = 150
// The pages that are saved. Anything else (product pages, account, checkout…) is always built.
const CACHED_PATHS = [/^\/$/, /^\/new-arrivals$/, /^\/best-sellers$/, /^\/category\/[a-z0-9-]{1,60}$/]
const LANGS = ['en', 'ar'] as const
type Lang = (typeof LANGS)[number]

interface Variant {
  lang: Lang
  dark: boolean
  intro: boolean
}

interface Entry {
  html: string
  br: Buffer
  gzip: Buffer
  at: number
  refreshing: boolean
}

export type PageCopy = Pick<Entry, 'html' | 'br' | 'gzip'>

const entries = new Map<string, Entry>()

// Links shared on Facebook, Google ads, WhatsApp… add these; the page is the same with them.
const IGNORED_QUERY = /^(utm_\w+|fbclid|gclid|igshid|ttclid|ref)$/

/** The visitor's language as @nuxtjs/i18n picks it: the saadawy-lang cookie, else the browser's. */
function pickLang(event: H3Event): { lang: Lang; fromCookie: boolean } {
  const cookie = getCookie(event, 'saadawy-lang')
  if (cookie === 'ar' || cookie === 'en') return { lang: cookie, fromCookie: true }

  const header = getHeader(event, 'accept-language') || ''
  const tags = header.split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';')
      const q = Number(params.find((p) => p.trim().startsWith('q='))?.split('=')[1] ?? 1)
      return { base: tag.toLowerCase().split('-')[0], q: Number.isFinite(q) ? q : 0, index }
    })
    .filter((t) => t.base && t.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
  const match = tags.find((t) => (LANGS as readonly string[]).includes(t.base!))
  return { lang: (match?.base as Lang) ?? 'en', fromCookie: false }
}

/** The cache key for this request, or null when it must be built fresh. */
export function pageCacheKey(event: H3Event): { key: string; variant: Variant; langFromCookie: boolean } | null {
  // Local dev: always build, so edits show up right away.
  if (import.meta.dev || event.method !== 'GET') return null
  const url = getRequestURL(event)
  if (!CACHED_PATHS.some((path) => path.test(url.pathname))) return null
  if ([...url.searchParams.keys()].some((key) => !IGNORED_QUERY.test(key))) return null

  const cookies = parseCookies(event)
  // Signed in (Supabase session cookies start with sb-): their page shows their account.
  if (Object.keys(cookies).some((name) => name.startsWith('sb-'))) return null

  const { lang, fromCookie } = pickLang(event)
  const variant: Variant = { lang, dark: cookies['saadawy-theme'] === 'dark', intro: !cookies['saadawy-intro-seen'] }
  return { key: `${url.pathname}|${variant.lang}|${variant.dark ? 'dark' : 'light'}|${variant.intro ? 'intro' : 'nointro'}`, variant, langFromCookie: fromCookie }
}

/** A saved copy, and whether it is old enough that this request should build a new one. */
export function readPageCache(key: string): { copy: PageCopy; refresh: boolean } | null {
  const entry = entries.get(key)
  if (!entry) return null
  // Most recently used last, so the oldest-used is first when the list is full.
  entries.delete(key)
  entries.set(key, entry)
  const stale = Date.now() - entry.at > PAGE_CACHE_MS
  if (!stale) return { copy: entry, refresh: false }
  // Old: one request builds a new copy, everyone else still gets this one meanwhile.
  if (entry.refreshing) return { copy: entry, refresh: false }
  entry.refreshing = true
  setTimeout(() => { entry.refreshing = false }, 30_000) // in case that build fails
  return { copy: entry, refresh: true }
}

/** Saves the built page, after checking it really is the page for this key. */
export function writePageCache(key: string, variant: Variant, html: string) {
  const htmlTag = html.match(/<html[^>]*>/)?.[0] ?? ''
  const okLang = htmlTag.includes(`lang="${variant.lang}"`)
  const okTheme = /class="[^"]*\bdark\b/.test(htmlTag) === variant.dark
  // The intro's overlay element (the class name alone also appears in the page's CSS).
  const okIntro = /class="[^"]*\bloading-bg\b/.test(html) === variant.intro
  if (!okLang || !okTheme || !okIntro) {
    entries.delete(key)
    return false
  }
  entries.delete(key)
  while (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!)
  entries.set(key, {
    html,
    br: brotliCompressSync(html, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9 } }),
    gzip: gzipSync(html, { level: 9 }),
    at: Date.now(),
    refreshing: false,
  })
  return true
}
