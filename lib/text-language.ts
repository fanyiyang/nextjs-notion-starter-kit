/** Tells Chinese text from everything else, to pick its type settings. */
export function getTextLanguage(text: string): 'zh' | 'en' {
  return /[\u4E00-\u9FFF]/.test(text) ? 'zh' : 'en'
}
