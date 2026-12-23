import { type PageBlock } from 'notion-types'
import { getBlockTitle } from 'notion-utils'
import { useNotionContext } from 'react-notion-x'

import { formatPostDate } from '@/lib/format-post-date'
import { getPostDate } from '@/lib/post-date'
import { getTextLanguage } from '@/lib/text-language'

import styles from './PostMeta.module.css'

/** The date under a post's title, in place of its table of properties. */
export function PostMeta({ block }: { block: PageBlock }) {
  const { recordMap } = useNotionContext()
  const { day } = getPostDate(block, recordMap)
  const language = getTextLanguage(getBlockTitle(block, recordMap))

  return (
    <time className={styles.date} dateTime={day}>
      {formatPostDate(day, language, 'long')}
    </time>
  )
}
