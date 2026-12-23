import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue } from 'notion-utils'

import { toMarkup } from './rich-text'

/** One piece of text of a post: a property of one of its Notion blocks. */
export interface TextItem {
  blockId: string
  property: string
  text: Decoration[]
}

/** What there is to read in a post under its title. */
export function getBodyText(
  postId: string,
  recordMap: ExtendedRecordMap
): string {
  return getTextItems(postId, recordMap)
    .filter((item) => item.blockId !== postId)
    .map((item) => item.text.map(([text]) => text).join(''))
    .join('\n')
}

/** Text of a post by block and property, as Notion keeps it. */
export type TextByBlock = Record<string, Record<string, Decoration[]>>

const skippedTypes = new Set(['code', 'equation', 'embed', 'bookmark'])

// about as much as a model translates in ten seconds
const maxPartLength = 1200

/**
 * Splits what there is to read in a post, from the title down, into parts that
 * are translated side by side.
 */
export function getTranslationParts(
  postId: string,
  recordMap: ExtendedRecordMap
): TextItem[][] {
  const parts: TextItem[][] = []
  let length = Infinity

  for (const item of getTextItems(postId, recordMap)) {
    const itemLength = getLength(toMarkup(item.text))
    if (length + itemLength > maxPartLength) {
      parts.push([])
      length = 0
    }
    parts.at(-1).push(item)
    length += itemLength
  }

  return parts
}

function getTextItems(
  blockId: string,
  recordMap: ExtendedRecordMap,
  isRoot = true
): TextItem[] {
  const block = getBlockValue(recordMap.block[blockId]) as Block
  if (!block || block.alive === false) return []

  const properties = (block.properties ?? {}) as Record<string, Decoration[]>
  const names = skippedTypes.has(block.type)
    ? ['caption']
    : block.type === 'table_row'
      ? Object.keys(properties)
      : ['title', 'caption']
  const items = names
    .filter((name) => properties[name]?.some(([text]) => /\p{L}/u.test(text)))
    .map((name) => ({
      blockId,
      property: name,
      text: properties[name]
    }))

  // pages and databases inside the post are not part of its text
  const isSeparate =
    !isRoot &&
    ['page', 'collection_view', 'collection_view_page'].includes(block.type)
  return isSeparate
    ? []
    : [
        ...items,
        ...(block.content ?? []).flatMap((id) =>
          getTextItems(id, recordMap, false)
        )
      ]
}

/** Counts a Chinese character as two, since it says more than a letter. */
function getLength(text: string): number {
  return text.length + (text.match(/[\u4E00-\u9FFF]/g)?.length ?? 0) * 2
}
