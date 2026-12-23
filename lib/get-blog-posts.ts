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

export interface BlogPost {
  id: string
  title: string
  path: string
  // publish date in milliseconds since the epoch
  date: number
}

/**
 * Lists the posts in the Notion blog database, newest first.
 *
 * A post is dated by its "Published" property, or by when its Notion page was
 * created if that is empty. Posts whose "Public" checkbox is unticked are left
 * out.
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
        (getPageProperty<boolean | null>('Public', block, recordMap) ?? true)
    )
    .map((block) => ({
      id: block.id,
      title: getBlockTitle(block, recordMap),
      path: `/${getCanonicalPageId(block.id, recordMap, { uuid: false }) || parsePageId(block.id, { uuid: false })}`,
      date:
        getPageProperty<number>('Published', block, recordMap) ||
        block.created_time
    }))
    .filter((post) => post.title)
    .toSorted((a, b) => b.date - a.date)
}
