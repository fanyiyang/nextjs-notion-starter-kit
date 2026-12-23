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

/**
 * Tells what a longer text is written in, when there may be a few words or a
 * quotation of the other language in it.
 */
export function getMainLanguage(text: string): Language {
  const characters = text.match(/[\u4E00-\u9FFF]/g)?.length ?? 0
  const words = text.match(/[a-z]+/gi)?.length ?? 0
  return characters > words ? 'zh' : 'en'
}

export function getOtherLanguage(language: Language): Language {
  return language === 'zh' ? 'en' : 'zh'
}
