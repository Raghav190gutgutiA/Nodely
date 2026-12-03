import type { Degree } from '../api/types'

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** Backend timestamps are UTC LocalDateTime without a zone suffix. */
export function timeAgo(iso: string): string {
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`)
  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000], ['month', 2592000], ['week', 604800],
    ['day', 86400], ['hour', 3600], ['minute', 60],
  ]
  for (const [unit, secs] of units) {
    if (Math.abs(seconds) >= secs) return rtf.format(Math.round(seconds / secs), unit)
  }
  return 'just now'
}

export function initials(name?: string | null): string {
  if (!name) return '?'
  return name.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('')
}

export function degreeLabel(degree: Degree, introducers: string[] = []): string {
  switch (degree) {
    case 0: return 'You'
    case 1: return '1st'
    case 2: return introducers.length ? `2nd · via ${introducers[0]}` : '2nd'
    default: return 'Outside network'
  }
}

/** Turns "[post:42]" / "[post:42, post:43]" citations into markdown links. */
export function linkifyCitations(markdown: string): string {
  return markdown.replace(/\[((?:post:\d+(?:,\s*)?)+)\]/g, (_m, group: string) =>
    group.split(/,\s*/).map(ref => {
      const id = ref.replace('post:', '')
      return `[post ${id}](#post-${id})`
    }).join(', '),
  )
}
