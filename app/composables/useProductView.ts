const KEY = 'saadawy-viewed-today'

/**
 * Counts a product as viewed, once a day per browser: refreshing or coming back the same day
 * doesn't add another view.
 */
export function countProductView(id: string | null | undefined) {
  if (!import.meta.client || !id) return
  const day = new Date().toDateString()
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    const ids: string[] = saved?.day === day && Array.isArray(saved.ids) ? saved.ids : []
    if (ids.includes(id)) return
    localStorage.setItem(KEY, JSON.stringify({ day, ids: [...ids, id] }))
  } catch {
    // Storage is blocked or full: still count the view.
  }
  $fetch('/api/products/view', { method: 'POST', body: { id }, keepalive: true }).catch(() => {})
}
