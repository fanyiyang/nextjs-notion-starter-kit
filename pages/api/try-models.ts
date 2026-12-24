import { type NextApiRequest, type NextApiResponse } from 'next'

import { getBlogPosts } from '@/lib/get-blog-posts'
import { getPage } from '@/lib/notion'
import { getPostLanguage } from '@/lib/post-versions'
import { toMarkup } from '@/lib/rich-text'
import { getOtherLanguage } from '@/lib/text-language'
import { translatePart } from '@/lib/translate-part'
import { getTextItems, splitTextItems } from '@/lib/translation-parts'

export const config = { maxDuration: 60 }

// only on this test branch: one text translated by several models
export default async function tryModels(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (process.env.VERCEL_ENV !== 'preview') return res.status(404).end()
  const token = req.headers['x-vercel-oidc-token'] as string
  const models = String(req.query.models).split(',')
  const only = req.query.parts && String(req.query.parts).split(',').map(Number)
  const times = Number(req.query.times ?? 1)

  const [post] = await getBlogPosts()
  const id = String(req.query.page ?? post.id)
  const recordMap = await getPage(id)
  const items = getTextItems(id, recordMap)
  const to = getOtherLanguage(getPostLanguage(id, recordMap))
  const parts = splitTextItems(items)

  const lines = [`${parts.length} parts, to ${to}`]
  for (const model of models) {
    for (let time = 0; time < times; time++) {
      const start = Date.now()
      const results = await Promise.all(
        parts.map(async (part, i) => {
          if (only && !only.includes(i)) return ''
          try {
            const texts = await translatePart(part, {
              title: post.title,
              before: '',
              to,
              token,
              model
            })
            return `[${i}] ${texts.map((text) => toMarkup(text)).join('\n')}`
          } catch (err) {
            return `[${i}] ERROR ${err.message}`
          }
        })
      )
      lines.push(
        `=== ${model} ${Date.now() - start} ms`,
        ...results.filter(Boolean)
      )
    }
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).send(lines.join('\n'))
}
