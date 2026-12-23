import { type Block, type ExtendedRecordMap } from 'notion-types'
import { getBlockTitle, getBlockValue } from 'notion-utils'

export interface PostTitle {
  title: string
  subtitle: string | null
}

/**
 * What comes after the first colon in a post's title is its subtitle:
 * "Title: subtitle" or "标题：副标题". A plain colon counts only before a space,
 * so that a time like 9:30 stays whole.
 */
export function splitPostTitle(text: string): PostTitle {
  const match = /^(.+?)\s*(?:：|:\s)\s*(\S.*)$/.exec(text.trim())
  return match
    ? { title: match[1]!, subtitle: match[2]! }
    : { title: text.trim(), subtitle: null }
}

/** Leaves only the main title in the heading of a post that has a subtitle. */
export function hideSubtitle(
  postId: string,
  recordMap: ExtendedRecordMap
): ExtendedRecordMap {
  const post = getBlockValue(recordMap.block[postId]) as Block | undefined
  if (!post) return recordMap

  const { title, subtitle } = splitPostTitle(getBlockTitle(post, recordMap))
  if (!subtitle) return recordMap

  return {
    ...recordMap,
    block: {
      ...recordMap.block,
      [postId]: {
        ...recordMap.block[postId]!,
        value: {
          ...post,
          properties: { ...post.properties, title: [[title]] }
        } as Block
      }
    }
  }
}
