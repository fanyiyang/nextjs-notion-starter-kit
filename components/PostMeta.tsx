import cs from 'classnames'
import Link from 'next/link'
import { type PageBlock } from 'notion-types'
import * as React from 'react'
import { useNotionContext } from 'react-notion-x'

import { formatPostDate } from '@/lib/format-post-date'
import { getPostDate } from '@/lib/post-date'
import { splitPostTitle } from '@/lib/post-title'
import { type PostVersion } from '@/lib/post-versions'
import {
  getOtherLanguage,
  getTextLanguage,
  type Language,
  languageNames
} from '@/lib/text-language'
import { type MachineTranslation } from '@/lib/use-machine-translation'

import styles from './PostMeta.module.css'

/** The title of the post on the page, with its subtitle. */
export const PostTitleContext = React.createContext('')

/** The language of the text on the page, translated or not. */
export const PostLanguageContext = React.createContext<Language>('en')

/** The languages that the post on the page can be read in. */
export const PostVersionsContext = React.createContext<PostVersion[]>([])

/** The machine translation of the post on the page, if it can have one. */
export const TranslationContext =
  React.createContext<MachineTranslation | null>(null)

/**
 * What is under a post's title, in place of its table of properties: its
 * subtitle, the date, and a link to the post in its other language.
 */
export function PostMeta({ block }: { block: PageBlock }) {
  const { recordMap } = useNotionContext()
  const { day } = getPostDate(block, recordMap)
  const title = React.useContext(PostTitleContext)
  const language = React.useContext(PostLanguageContext)
  const versions = React.useContext(PostVersionsContext)
  // pages of other databases come here too, and keep their titles whole
  const subtitle = versions.length ? splitPostTitle(title).subtitle : null
  const others =
    versions.length > 1
      ? versions.filter((version) => version.language !== language)
      : []

  return (
    <>
      {subtitle && (
        <p className={styles.subtitle} lang={getTextLanguage(title)}>
          {subtitle}
        </p>
      )}
      <div className={styles.meta}>
        <time dateTime={day}>{formatPostDate(day, language, 'long')}</time>

        {others.map((version) => (
          <Link
            key={version.language}
            href={version.path}
            hrefLang={version.language}
            lang={version.language}
            className={styles.language}
          >
            {languageNames[version.language]}
          </Link>
        ))}

        <TranslateButton language={language} />
      </div>
    </>
  )
}

const translateLabels = {
  zh: {
    off: 'Translate to English',
    loading: 'Translating…',
    failed: 'Translation failed, try again',
    on: '看英文原文',
    note: '机器翻译'
  },
  en: {
    off: '翻译成中文',
    loading: '翻译中…',
    failed: '翻译没成功，再试一次',
    on: 'Read the Chinese original',
    note: 'Machine translation'
  }
}

/** `language` is that of the text on the page, translated or not. */
function TranslateButton({ language }: { language: Language }) {
  const translation = React.useContext(TranslationContext)
  if (!translation) {
    return null
  }

  const { state, toggle } = translation
  const labels = translateLabels[language]
  const other = getOtherLanguage(language)

  return (
    <>
      {state === 'on' && <span>{labels.note}</span>}
      <button
        type='button'
        className={cs(styles.language, state === 'loading' && styles.loading)}
        // the button speaks to those who can't read the page as it is
        lang={state === 'on' ? language : other}
        aria-busy={state === 'loading'}
        onClick={toggle}
      >
        {labels[state]}
      </button>
    </>
  )
}
