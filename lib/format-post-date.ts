/** Prints a YYYY-MM-DD date, short like 12/22/26 or long in the post's language. */
export function formatPostDate(
  day: string,
  language: 'zh' | 'en',
  style: 'short' | 'long' = 'short'
) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(
    style === 'long' && language === 'zh' ? 'zh-CN' : 'en-US',
    style === 'long'
      ? { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }
      : { year: '2-digit', month: 'numeric', day: 'numeric', timeZone: 'UTC' }
  )
}
