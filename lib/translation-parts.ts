import { createHash } from 'node:crypto'

import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue } from 'notion-utils'

import { toMarkup } from './rich-text'
import { getMainLanguage, type Language } from './text-language'

/** One piece of text of a post: a property of one of its Notion blocks. */
export interface TextItem {
  /** the block and the property */
  key: string
  blockId: string
  property: string
  text: Decoration[]
  /** changes with the text */
  hash: string
}

const skippedTypes = new Set(['code', 'equation', 'embed', 'bookmark'])

// a few paragraphs: enough to follow the thread, short enough to stay exact
const maxPartLength = 2400

/** Splits texts into parts that can be translated side by side. */
export function splitTextItems(items: TextItem[]): TextItem[][] {
  const parts: TextItem[][] = []
  let length = Infinity

  for (const item of items) {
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

/** Lists what there is to read in a post, from the title down. */
export function getTextItems(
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
      key: `${blockId} ${name}`,
      blockId,
      property: name,
      text: properties[name],
      hash: createHash('sha1')
        .update(JSON.stringify(properties[name]))
        .digest('base64url')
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

/**
 * Finds the paragraphs that the translation of a post goes without: the
 * author's own version, in brackets, of the quotation right above it, when the
 * quotation is in the language of the translation already.
 */
export function getGlosses(items: TextItem[], to: Language): Set<string> {
  const texts = items.map((item) => item.text.map(([text]) => text).join(''))
  return new Set(
    items
      .filter(
        (_, i) =>
          i > 0 &&
          /^\s*[(（][\S\s]{20,}[)）]\s*$/.test(texts[i]) &&
          getMainLanguage(texts[i]) !== to &&
          getMainLanguage(texts[i - 1]) === to
      )
      .map((item) => item.blockId)
  )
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

/** Counts a Chinese character as two, since it says more than a letter. */
function getLength(text: string): number {
  return text.length + (text.match(/[\u4E00-\u9FFF]/g)?.length ?? 0) * 2
}
