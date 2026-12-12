import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  beforeSend,
  registerPrivateAnalyticsPath,
  scrubAnalyticsUrl,
  trackEvent,
} from '@/foundation/lib/analytics'

registerPrivateAnalyticsPath(/^\/private(?:\/|$)/, '/private/:token')

describe('scrubAnalyticsUrl', () => {
  it('replaces id segments', () => {
    expect(scrubAnalyticsUrl('/notes/123')).toBe('/notes/:id')
    expect(scrubAnalyticsUrl('/x/3f2a1b4c-1d2e-4f5a-8b9c-0d1e2f3a4b5c/y')).toBe('/x/:id/y')
    expect(scrubAnalyticsUrl('/notes/new')).toBe('/notes/new')
  })

  it('collapses registered private paths', () => {
    expect(scrubAnalyticsUrl('/private/abcDEF123/meeting-with-dr-jensen')).toBe('/private/:token')
    expect(scrubAnalyticsUrl('/private')).toBe('/private/:token')
    expect(scrubAnalyticsUrl('/privateer')).toBe('/privateer')
  })

  it('keeps only utm parameters and drops the hash', () => {
    expect(scrubAnalyticsUrl('/reset-password?token=secret')).toBe('/reset-password')
    expect(scrubAnalyticsUrl('/notes?q=diagnosis&view=4&utm_source=news#x')).toBe(
      '/notes?utm_source=news',
    )
  })

  it('keeps an absolute URL absolute and leaves other sites alone', () => {
    const origin = window.location.origin
    expect(scrubAnalyticsUrl(`${origin}/notes/5?code=x`)).toBe(`${origin}/notes/:id`)
    expect(scrubAnalyticsUrl('https://www.google.com/search?q=notes')).toBe(
      'https://www.google.com/search?q=notes',
    )
  })
})

describe('beforeSend', () => {
  it('scrubs url and referrer and hides the title of a rewritten page', () => {
    const payload = beforeSend('event', {
      url: '/private/tok/my-note',
      referrer: '/notes/7',
      title: 'My note · App',
      website: 'w',
    })
    expect(payload).toEqual({
      url: '/private/:token',
      referrer: '/notes/:id',
      title: '/private/:token',
      website: 'w',
    })
  })

  it('keeps the title of a page it did not change', () => {
    expect(beforeSend('event', { url: '/record', title: 'Record' }).title).toBe('Record')
  })
})

describe('trackEvent', () => {
  afterEach(() => {
    delete window.umami
  })

  it('does nothing without the script and never throws', () => {
    expect(() => trackEvent('signup')).not.toThrow()
    window.umami = {
      track: () => {
        throw new Error('blocked')
      },
    }
    expect(() => trackEvent('signup')).not.toThrow()
  })

  it('sends the event', () => {
    const track = vi.fn()
    window.umami = { track }
    trackEvent('checkout-started', { trial: true })
    expect(track).toHaveBeenCalledWith('checkout-started', { trial: true })
  })
})
