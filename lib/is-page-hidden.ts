import { type Block, type ExtendedRecordMap } from 'notion-types'
import { getPageProperty } from 'notion-utils'

import { isPostLive } from './post-date'

/**
 * Whether a page is kept off the site: its "Public" checkbox is not ticked, or
 * it is a post whose time has not come.
 */
export function isPageHidden(
  block: Block,
  recordMap: ExtendedRecordMap
): boolean {
  return (
    !(getPageProperty<boolean | null>('Public', block, recordMap) ?? true) ||
    (block.type === 'page' && !isPostLive(block, recordMap))
  )
}
