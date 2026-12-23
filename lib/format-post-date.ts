/** Notion dates have no time zone, so format them in UTC to keep the same day. */
export function formatPostDate(
  date: number,
  language: 'zh' | 'en',
  style: 'short' | 'long' = 'short'
) {
  return new Date(date).toLocaleDateString(
    style === 'long' && language === 'zh' ? 'zh-CN' : 'en-US',
    style === 'long'
      ? { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }
      : { year: '2-digit', month: 'numeric', day: 'numeric', timeZone: 'UTC' }
  )
}
