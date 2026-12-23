import { type ExtendedRecordMap, type PageBlock } from 'notion-types'
import {
  getBlockTitle,
  getBlockValue,
  getPageProperty,
  parsePageId
} from 'notion-utils'

import { blogDatabaseId } from './config'
import { getCanonicalPageId } from './get-canonical-page-id'
import { getPage } from './notion'
import { getPostDate, isPostLive } from './post-date'

export interface BlogPost {
  id: string
  title: string
  path: string
  // when it went live, in milliseconds since the epoch
  time: number
  // the date to print, as YYYY-MM-DD
  day: string
  // when its Notion page was last edited
  editedTime: number
}

/**
 * Lists the posts in the Notion blog database, newest first.
 *
 * Drafts ("Public" is not ticked) and scheduled posts ("Published" is in the
 * future) are left out. The homepage is rebuilt every few seconds while people
 * visit it, so a scheduled post shows up by itself when its time comes.
 */
export async function getBlogPosts(): Promise<BlogPost[]> {
  if (!blogDatabaseId) {
    return []
  }

  const recordMap = await getPage(blogDatabaseId)
  return getBlogPostsFromRecordMap(recordMap)
}

export function getBlogPostsFromRecordMap(
  recordMap: ExtendedRecordMap
): BlogPost[] {
  const collectionIds = new Set(Object.keys(recordMap.collection || {}))

  return Object.keys(recordMap.block)
    .map((id) => getBlockValue(recordMap.block[id]) as PageBlock)
    .filter(
      (block) =>
        block?.type === 'page' &&
        block.alive !== false &&
        block.parent_table === 'collection' &&
        collectionIds.has(block.parent_id) &&
        !(block as { is_template?: boolean }).is_template &&
        (getPageProperty<boolean | null>('Public', block, recordMap) ?? true) &&
        isPostLive(block, recordMap)
    )
    .map((block) => ({
      id: block.id,
      title: getBlockTitle(block, recordMap),
      path: `/${getCanonicalPageId(block.id, recordMap, { uuid: false }) || parsePageId(block.id, { uuid: false })}`,
      ...getPostDate(block, recordMap),
      editedTime: block.last_edited_time ?? 0
    }))
    .filter((post) => post.title)
    .toSorted((a, b) => b.time - a.time)
}
