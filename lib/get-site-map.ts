import { getAllPagesInSpace, getBlockValue, uuidToId } from 'notion-utils'
import pMemoize from 'p-memoize'

import type * as types from './types'
import { isBlogDatabase, isHomepagePhotoPage } from './blog-database'
import * as config from './config'
import { includeNotionIdInUrls } from './config'
import { getCanonicalPageId } from './get-canonical-page-id'
import { isPageHidden } from './is-page-hidden'
import { getPageRecordMap } from './notion-api'
import { findTranslation, getPostLanguage } from './post-versions'
import { getOtherLanguage } from './text-language'

const uuid = !!includeNotionIdInUrls

export async function getSiteMap(): Promise<types.SiteMap> {
  const partialSiteMap = await getAllPages(
    config.rootNotionPageId,
    config.rootNotionSpaceId
  )

  return {
    site: config.site,
    ...partialSiteMap
  } as types.SiteMap
}

const getAllPages = pMemoize(getAllPagesImpl, {
  cacheKey: (...args) => JSON.stringify(args)
})

const getPage = async (pageId: string, ...args) => {
  console.log('\nnotion getPage', uuidToId(pageId))
  return getPageRecordMap(pageId, ...args)
}

async function getAllPagesImpl(
  rootNotionPageId: string,
  rootNotionSpaceId: string
): Promise<Partial<types.SiteMap>> {
  const pageMap = await getAllPagesInSpace(
    rootNotionPageId,
    rootNotionSpaceId,
    getPage
  )

  const canonicalPageMap = Object.keys(pageMap).reduce(
    (map, pageId: string) => {
      const recordMap = pageMap[pageId]
      if (!recordMap) {
        throw new Error(`Error loading page "${pageId}"`)
      }

      if (isBlogDatabase(pageId) || isHomepagePhotoPage(pageId)) {
        return map
      }

      const block = getBlockValue(recordMap.block[pageId])
      if (isPageHidden(block, recordMap)) {
        return map
      }

      // pages inside a post go by the post: they are hidden while it is, and
      // its translation has an address under the post's
      const parentMap = pageMap[block.parent_id]
      const parent = getBlockValue(parentMap?.block[block.parent_id])
      if (parent && isPageHidden(parent, parentMap)) {
        return map
      }
      const isTranslation =
        parent?.parent_table === 'collection' &&
        findTranslation(parent.id, parentMap)?.id === pageId

      const canonicalPageId = isTranslation
        ? `${getCanonicalPageId(parent.id, parentMap, { uuid })}/${getOtherLanguage(getPostLanguage(parent.id, parentMap))}`
        : getCanonicalPageId(pageId, recordMap, { uuid })

      if (map[canonicalPageId]) {
        // you can have multiple pages in different collections that have the same id
        // TODO: we may want to error if neither entry is a collection page
        console.warn('error duplicate canonical page id', {
          canonicalPageId,
          pageId,
          existingPageId: map[canonicalPageId]
        })

        return map
      } else {
        return {
          ...map,
          [canonicalPageId]: pageId
        }
      }
    },
    {}
  )

  return {
    pageMap,
    canonicalPageMap
  }
}
