import Link from 'next/link'
import { type PageBlock } from 'notion-types'
import * as React from 'react'
import { useNotionContext } from 'react-notion-x'

import { formatPostDate } from '@/lib/format-post-date'
import { getPostDate } from '@/lib/post-date'
import { splitPostTitle } from '@/lib/post-title'
import { type PostVersion } from '@/lib/post-versions'
import {
  getTextLanguage,
  type Language,
  languageNames
} from '@/lib/text-language'

import styles from './PostMeta.module.css'

/** The title of the post on the page, with its subtitle. */
export const PostTitleContext = React.createContext('')

/** The language of the text on the page, translated or not. */
export const PostLanguageContext = React.createContext<Language>('en')

/** The languages that the post on the page can be read in. */
export const PostVersionsContext = React.createContext<PostVersion[]>([])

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

  const isMachine = versions.find(
    (version) => version.language === language
  )?.isMachine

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

        {isMachine && (
          <span>{language === 'zh' ? '机器翻译' : 'Machine translation'}</span>
        )}
      </div>
    </>
  )
}
