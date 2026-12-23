import { type PageBlock } from 'notion-types'
import { getBlockTitle, getPageProperty } from 'notion-utils'
import { useNotionContext } from 'react-notion-x'

import { formatPostDate } from '@/lib/format-post-date'
import { getTextLanguage } from '@/lib/text-language'

import styles from './PostMeta.module.css'

/** The date under a post's title, in place of its table of properties. */
export function PostMeta({ block }: { block: PageBlock }) {
  const { recordMap } = useNotionContext()
  const date =
    getPageProperty<number>('Published', block, recordMap) || block.created_time
  const language = getTextLanguage(getBlockTitle(block, recordMap))

  return (
    <time
      className={styles.date}
      dateTime={new Date(date).toISOString().slice(0, 10)}
    >
      {formatPostDate(date, language, 'long')}
    </time>
  )
}
