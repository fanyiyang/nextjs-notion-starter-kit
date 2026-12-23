export type Language = 'zh' | 'en'

/** What each language calls itself. */
export const languageNames: Record<Language, string> = {
  zh: '中文',
  en: 'English'
}

/** Tells Chinese text from everything else, to pick its type settings. */
export function getTextLanguage(text: string): Language {
  return /[\u4E00-\u9FFF]/.test(text) ? 'zh' : 'en'
}
