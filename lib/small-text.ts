import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue } from 'notion-utils'

/**
 * Notion has no small text for a single paragraph, so a post's paragraph that
 * is gray from start to end stands for one. Colors put on the words are moved
 * to the paragraph, where the styles can find them.
 */
export function markSmallText(recordMap: ExtendedRecordMap): ExtendedRecordMap {
  const marked: ExtendedRecordMap['block'] = {}

  for (const [id, entry] of Object.entries(recordMap.block)) {
    const block = getBlockValue(entry) as Block | undefined
    if (block?.type !== 'text' || block.format?.block_color) continue
    if (!isGray(block.properties?.title)) continue

    marked[id] = {
      ...entry,
      value: {
        ...block,
        format: { ...block.format, block_color: 'gray' }
      } as Block
    }
  }

  return Object.keys(marked).length
    ? { ...recordMap, block: { ...recordMap.block, ...marked } }
    : recordMap
}

function isGray(text?: Decoration[]): boolean {
  const runs = text?.filter(([content]) => content.trim()) ?? []
  return (
    runs.length > 0 &&
    runs.every(([, formats]) =>
      formats?.some(([type, value]) => type === 'h' && value === 'gray')
    )
  )
}
