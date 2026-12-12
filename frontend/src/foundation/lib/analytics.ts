/**
 * Umami analytics (cookieless; loaded only when VITE_UMAMI_SCRIPT_URL is set,
 * see `umamiScript()` in vite.config.ts). Everything here does nothing when
 * the script isn't on the page.
 *
 * Every payload passes `beforeSend` first (the script's `data-before-send`),
 * which keeps secrets and user content out of Umami: id segments become `:id`,
 * paths a module registers as private (a share link's token, say) are
 * collapsed, the query string keeps only `utm_*` campaign parameters, the hash
 * is dropped, and a rewritten page's title (which may name user content) is
 * replaced by its path.
 */

interface UmamiPayload {
  url?: string
  referrer?: string
  title?: string
  [key: string]: unknown
}

type EventData = Record<string, string | number | boolean>

declare global {
  interface Window {
    umami?: { track: (event: string, data?: EventData) => void }
    umamiBeforeSend?: (type: string, payload: UmamiPayload) => UmamiPayload
  }
}

const pathRules: { pattern: RegExp; replacement: string }[] = []

/** Collapse paths matching `pattern` to `replacement` before they reach
 * analytics - for paths whose segments carry secrets or user content. */
export function registerPrivateAnalyticsPath(pattern: RegExp, replacement: string): void {
  pathRules.push({ pattern, replacement })
}

const ID_SEGMENT = /^(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

function scrubPath(path: string): string {
  for (const { pattern, replacement } of pathRules) {
    if (pattern.test(path)) return replacement
  }
  return path
    .split('/')
    .map((segment) => (ID_SEGMENT.test(segment) ? ':id' : segment))
    .join('/')
}

/** The URL as analytics may see it, in the form it was given (absolute or a
 * path). URLs of other sites (a referrer) are left alone. */
export function scrubAnalyticsUrl(url: string): string {
  const base = window.location.origin
  let parsed: URL
  try {
    parsed = new URL(url, base)
  } catch {
    return url
  }
  if (parsed.origin !== base) return url

  const query = new URLSearchParams()
  for (const [key, value] of parsed.searchParams) {
    if (key.startsWith('utm_')) query.append(key, value)
  }
  const search = query.size ? `?${query}` : ''
  const path = `${scrubPath(parsed.pathname)}${search}`
  return /^[a-z][a-z\d+.-]*:/i.test(url) ? `${parsed.origin}${path}` : path
}

export function beforeSend(_type: string, payload: UmamiPayload): UmamiPayload {
  const result = { ...payload }
  if (typeof payload.url === 'string') {
    result.url = scrubAnalyticsUrl(payload.url)
    if (result.url !== payload.url)
      result.title = new URL(result.url, window.location.origin).pathname
  }
  if (typeof payload.referrer === 'string' && payload.referrer) {
    result.referrer = scrubAnalyticsUrl(payload.referrer)
  }
  return result
}

/** Expose `beforeSend` under the name the script tag points to. Call before
 * the app mounts; the script looks it up on every send. */
export function installAnalytics(): void {
  window.umamiBeforeSend = beforeSend
}

/** Record a custom event (a step of the conversion funnel). Never throws, and
 * does nothing without the script (or when a blocker removed it). */
export function trackEvent(event: string, data?: EventData): void {
  try {
    window.umami?.track(event, data)
  } catch {
    // analytics must never break the app
  }
}
