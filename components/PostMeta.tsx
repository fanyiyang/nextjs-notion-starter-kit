import Link from 'next/link'
import { type PageBlock } from 'notion-types'
import { getBlockTitle } from 'notion-utils'
import * as React from 'react'
import { useNotionContext } from 'react-notion-x'

import { formatPostDate } from '@/lib/format-post-date'
import { getPostDate } from '@/lib/post-date'
import { type PostVersion } from '@/lib/post-versions'
import { getTextLanguage, languageNames } from '@/lib/text-language'

import styles from './PostMeta.module.css'

/** The languages that the post on the page can be read in. */
export const PostVersionsContext = React.createContext<PostVersion[]>([])

/**
 * The line under a post's title, in place of its table of properties: the date,
 * and a link to the post in its other language.
 */
export function PostMeta({ block }: { block: PageBlock }) {
  const { recordMap } = useNotionContext()
  const { day } = getPostDate(block, recordMap)
  const language = getTextLanguage(getBlockTitle(block, recordMap))
  const others = React.useContext(PostVersionsContext).filter(
    (version) => version.language !== language
  )

  return (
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
    </div>
  )
}
