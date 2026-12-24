import { type NextApiRequest, type NextApiResponse } from 'next'

import { getBlogPosts } from '@/lib/get-blog-posts'
import { getPage } from '@/lib/notion'
import {
  endWork,
  getPostTranslation,
  isUpToDate,
  startWork,
  updatePostTranslation
} from '@/lib/post-translation'
import { findTranslation, getPostLanguage } from '@/lib/post-versions'
import { getOtherLanguage } from '@/lib/text-language'

export const config = { maxDuration: 300 }

/**
 * Translates the live posts that are new or have changed, unless the author
 * has written the translation. Called every hour (see vercel.json) and when a
 * page of the site is made again and finds a translation behind.
 *
 * Anyone may call it: it takes nothing from the caller, and does nothing when
 * there is nothing to translate.
 */
export default async function translatePosts(
  req: NextApiRequest,
  res: NextApiResponse
) {
  res.setHeader('Cache-Control', 'no-store')
  const token = req.headers['x-vercel-oidc-token'] as string | undefined
  // the last parts need some time to come back
  const end = Date.now() + 230_000
  let translated = 0
  let missing = 0
  let failed = 0

  for (const post of await getBlogPosts()) {
    // the rest is for the next time
    if (missing || Date.now() > end) break

    const recordMap = await getPage(post.id)
    const to = getOtherLanguage(getPostLanguage(post.id, recordMap))
    if (
      findTranslation(post.id, recordMap) ||
      isUpToDate(
        post.id,
        recordMap,
        to,
        await getPostTranslation(post.id, to)
      ) ||
      !(await startWork())
    ) {
      continue
    }

    const result = await updatePostTranslation(post.id, recordMap, to, {
      token,
      end
    })
    translated += result.translated
    missing += result.missing
    failed += result.failed
    await endWork(failed > 0)
  }

  res.status(200).json({ translated, missing })
}
