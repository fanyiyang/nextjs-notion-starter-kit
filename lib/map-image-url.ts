import { type Block } from 'notion-types'
import { defaultMapImageUrl } from 'notion-utils'

import { defaultPageCover, defaultPageIcon } from './config'
import { getPermanentImageUrl } from './permanent-image-url'

export const mapImageUrl = (url: string | undefined, block: Block) => {
  if (url === defaultPageCover || url === defaultPageIcon) {
    return url
  }

  return (
    (url && getPermanentImageUrl(url, block)) || defaultMapImageUrl(url, block)
  )
}
