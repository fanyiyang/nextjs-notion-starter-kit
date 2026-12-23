import { type Block, type ExtendedRecordMap } from 'notion-types'
import { getBlockIcon, getBlockValue, isUrl, parsePageId } from 'notion-utils'

import { homepagePhotoPageId, rootNotionPageId } from './config'
import { mapImageUrl } from './map-image-url'
import { getPage } from './notion'

export interface HomepagePhoto {
  src: string
  /** width divided by height, when Notion knows it */
  ratio: number | null
}

/**
 * The photo beside the list of posts: the first image on its Notion page, or
 * the root page's icon while there is none. Unticking the checkbox on that
 * page hides it.
 */
export async function getHomepagePhoto(): Promise<HomepagePhoto | null> {
  if (!homepagePhotoPageId) {
    return null
  }

  try {
    const recordMap = await getPage(homepagePhotoPageId)
    const blocks = getBlocksInOrder(homepagePhotoPageId, recordMap)

    const checkbox = blocks.find((block) => block.type === 'to_do')
    if (checkbox && checkbox.properties?.checked?.[0]?.[0] !== 'Yes') {
      return null
    }

    const image = blocks.find((block) => block.type === 'image')
    const source =
      image &&
      (recordMap.signed_urls?.[image.id] ??
        image.properties?.source?.[0]?.[0] ??
        image.format?.display_source)
    if (source) {
      const { block_width: width, block_aspect_ratio: heightByWidth } =
        image.format ?? {}
      return {
        src: resize(mapImageUrl(source, image)),
        ratio: width && heightByWidth ? 1 / heightByWidth : null
      }
    }

    return getRootPageIcon(await getPage(rootNotionPageId))
  } catch (err) {
    // the list of posts matters more than the photo
    console.warn('error loading the homepage photo', err.message)
    return null
  }
}

/** Everything on a page from top to bottom, columns and toggles included. */
function getBlocksInOrder(id: string, recordMap: ExtendedRecordMap): Block[] {
  const block = getBlockValue(
    recordMap.block[id] ?? recordMap.block[parsePageId(id, { uuid: true })]
  )
  return block && block.alive !== false
    ? [
        block,
        ...(block.content ?? []).flatMap((childId) =>
          getBlocksInOrder(childId, recordMap)
        )
      ]
    : []
}

function getRootPageIcon(recordMap: ExtendedRecordMap): HomepagePhoto | null {
  const root = Object.values(recordMap.block)
    .map((entry) => getBlockValue(entry))
    .find((block) => block?.id.replaceAll('-', '') === rootNotionPageId)
  const icon = root && getBlockIcon(root, recordMap)

  return icon && isUrl(icon)
    ? { src: resize(mapImageUrl(icon, root)), ratio: null }
    : null
}

/** Asks Notion for a copy that is sharp enough at the size it is shown at. */
function resize(src: string): string {
  if (!src.startsWith('https://www.notion.so/image')) {
    return src
  }
  const url = new URL(src)
  url.searchParams.set('width', '720')
  return url.toString()
}
