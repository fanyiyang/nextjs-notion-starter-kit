import { type Block, type ExtendedRecordMap } from 'notion-types'
import { getBlockValue, parsePageId, uuidToId } from 'notion-utils'

import * as acl from './acl'
import { environment, pageUrlAdditions, pageUrlOverrides, site } from './config'
import { db } from './db'
import { getBlogPosts } from './get-blog-posts'
import { getSiteMap } from './get-site-map'
import { isPageHidden } from './is-page-hidden'
import { getPage } from './notion'

export async function resolveNotionPage(domain: string, rawPageId?: string) {
  let pageId: string
  let recordMap: ExtendedRecordMap

  if (rawPageId && rawPageId !== 'index') {
    pageId = parsePageId(rawPageId)

    if (!pageId) {
      // check if the site configuration provides an override or a fallback for
      // the page's URI
      const override =
        pageUrlOverrides[rawPageId] || pageUrlAdditions[rawPageId]

      if (override) {
        pageId = parsePageId(override)
      }
    }

    const useUriToPageIdCache = true
    const cacheKey = `uri-to-page-id:${domain}:${environment}:${rawPageId}`
    // TODO: should we use a TTL for these mappings or make them permanent?
    // const cacheTTL = 8.64e7 // one day in milliseconds
    const cacheTTL = undefined // disable cache TTL

    if (!pageId) {
      // look among the live posts first: this list is always fresh, while the
      // site map below is kept for as long as the server runs, so a new post
      // would be missing from it
      const posts = await getBlogPosts()
      pageId = posts.find((post) => post.path === `/${rawPageId}`)?.id
    }

    if (!pageId && useUriToPageIdCache) {
      try {
        // check if the database has a cached mapping of this URI to page ID
        pageId = await db.get(cacheKey)

        // console.log(`redis get "${cacheKey}"`, pageId)
      } catch (err) {
        // ignore redis errors
        console.warn(`redis error get "${cacheKey}"`, err.message)
      }
    }

    if (pageId) {
      recordMap = await getPage(pageId)
    } else {
      // handle mapping of user-friendly canonical page paths to Notion page IDs
      // e.g., /developer-x-entrepreneur versus /71201624b204481f862630ea25ce62fe
      const siteMap = await getSiteMap()
      pageId = siteMap?.canonicalPageMap[rawPageId]

      if (pageId) {
        // TODO: we're not re-using the page recordMap from siteMaps because it is
        // cached aggressively
        // recordMap = siteMap.pageMap[pageId]

        recordMap = await getPage(pageId)

        if (useUriToPageIdCache) {
          try {
            // update the database mapping of URI to pageId
            await db.set(cacheKey, pageId, cacheTTL)

            // console.log(`redis set "${cacheKey}"`, pageId, { cacheTTL })
          } catch (err) {
            // ignore redis errors
            console.warn(`redis error set "${cacheKey}"`, err.message)
          }
        }
      } else {
        // note: we're purposefully not caching URI to pageId mappings for 404s
        return {
          error: {
            message: `Not found "${rawPageId}"`,
            statusCode: 404
          }
        }
      }
    }
  } else {
    pageId = site.rootNotionPageId

    console.log(site)
    recordMap = await getPage(pageId)
  }

  // pages explicitly marked non-public via a "Public" checkbox property are
  // hidden even when accessed directly by page ID (the site map only guards
  // slug URLs, the sitemap, and the RSS feed), and so are scheduled posts and
  // whatever is inside a hidden page, like the translation of a draft
  const blockKeys = Object.keys(recordMap?.block || {})
  const block = getBlockValue(recordMap?.block?.[blockKeys[0]])
  if (
    block &&
    (isPageHidden(block, recordMap) || (await isInsideHiddenPage(block)))
  ) {
    return {
      error: {
        message: `Not found "${rawPageId}"`,
        statusCode: 404
      }
    }
  }

  const props = { site, recordMap, pageId }
  return { ...props, ...(await acl.pageAcl(props)) }
}

async function isInsideHiddenPage(block: Block): Promise<boolean> {
  const parentId = block.parent_table === 'block' && block.parent_id
  if (!parentId || uuidToId(parentId) === site.rootNotionPageId) {
    return false
  }

  const recordMap = await getPage(parentId)
  const parent = getBlockValue(recordMap.block[parentId])
  if (!parent) {
    return false
  }

  const isHidden = isPageHidden(parent, recordMap)
  return isHidden || isInsideHiddenPage(parent)
}
