import { type NextApiRequest, type NextApiResponse } from 'next'

import { getBlogPosts } from '@/lib/get-blog-posts'
import { getPage } from '@/lib/notion'
import { getPostLanguage } from '@/lib/post-versions'
import { toMarkup } from '@/lib/rich-text'
import { getOtherLanguage } from '@/lib/text-language'
import { isTranslationEnabled, translatePart } from '@/lib/translate-part'
import { getTranslationParts } from '@/lib/translation-parts'

export const config = { maxDuration: 60 }

/**
 * Translates one part of a live post into the site's other language.
 *
 * Only posts can be translated, and the answer is cached for as long as the
 * post is not edited, so readers can't run up the bill of the service.
 */
export default async function translate(
  req: NextApiRequest,
  res: NextApiResponse
) {
  res.setHeader('Cache-Control', 'no-store')

  // the query is part of what the cache goes by, so nothing extra may be in it
  const { post: id, edited, part } = req.query
  if (req.method !== 'GET' || Object.keys(req.query).length !== 3) {
    return res.status(400).json({ error: 'bad request' })
  }
  if (!isTranslationEnabled()) {
    return res.status(404).json({ error: 'translation is off' })
  }

  const post = (await getBlogPosts()).find((p) => p.id === id)
  if (!post) {
    return res.status(404).json({ error: 'not a post' })
  }
  if (String(post.editedTime) !== edited) {
    return res.status(409).json({ error: 'the post has changed' })
  }

  const recordMap = await getPage(post.id)
  const parts = getTranslationParts(post.id, recordMap)
  const items = /^\d+$/.test(String(part)) && parts[Number(part)]
  if (!items || String(Number(part)) !== part) {
    return res.status(404).json({ error: 'no such part' })
  }

  try {
    const texts = await translatePart(items, {
      title: post.title,
      before: (parts[Number(part) - 1] ?? [])
        .map((item) => toMarkup(item.text))
        .join('\n')
        .replaceAll(/<\/?\d+\/?>/g, '')
        .slice(-600),
      to: getOtherLanguage(getPostLanguage(post.id, recordMap))
    })

    res.setHeader(
      'Cache-Control',
      'public, max-age=0, s-maxage=31536000, must-revalidate'
    )
    res.status(200).json(texts)
  } catch (err) {
    console.error('translate error', post.id, part, err.message)
    res.status(502).json({ error: 'the translation failed' })
  }
}
