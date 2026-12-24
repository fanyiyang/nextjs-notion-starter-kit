import { getCache } from '@vercel/functions'
import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue } from 'notion-utils'

import { apiHost, host, isDev } from './config'
import { toMarkup } from './rich-text'
import { type Language } from './text-language'
import { translatePart } from './translate-part'
import { getTextItems, splitTextItems } from './translation-parts'

/**
 * The machine translation of a post: for each piece of its text, the
 * translation and the hash of the text it was made from. When the post is
 * edited, only the pieces that changed are translated again.
 */
export type PostTranslation = Record<
  string,
  { hash: string; text: Decoration[] }
>

// Vercel's Runtime Cache: it outlives deployments, and when something falls
// out of it, it is only translated once more
const maxAge = 365 * 24 * 60 * 60
const storage = () => getCache({ namespace: 'translations-test' })
const getKey = (postId: string, to: Language) => `${postId} ${to}`

/** The translation of a post as far as there is one. */
export async function getPostTranslation(
  postId: string,
  to: Language
): Promise<PostTranslation | undefined> {
  try {
    return ((await storage().get(getKey(postId, to))) ?? undefined) as
      | PostTranslation
      | undefined
  } catch (err) {
    console.warn('error reading a translation', postId, err.message)
    return undefined
  }
}

/** Whether every piece of the post has been translated as it reads now. */
export function isUpToDate(
  postId: string,
  recordMap: ExtendedRecordMap,
  translation: PostTranslation | undefined
): boolean {
  return getTextItems(postId, recordMap).every(
    ({ key, hash }) => translation?.[key]?.hash === hash
  )
}

/**
 * Translates what is new or changed in a post and keeps it. A piece that can't
 * be translated now stays as it was, for the next time.
 */
export async function updatePostTranslation(
  postId: string,
  recordMap: ExtendedRecordMap,
  to: Language,
  token?: string
): Promise<{ translated: number; failed: number }> {
  const items = getTextItems(postId, recordMap)
  const old = (await getPostTranslation(postId, to)) ?? {}
  const parts = splitTextItems(
    items.filter(({ key, hash }) => old[key]?.hash !== hash)
  )
  if (!parts.length) return { translated: 0, failed: 0 }

  const title = items
    .find(({ blockId }) => blockId === postId)
    ?.text.map(([text]) => text)
    .join('')
  const results = await Promise.all(
    parts.map(async (part) => {
      const start = items.indexOf(part[0])
      const before = items
        .slice(Math.max(0, start - 3), start)
        .map((item) => toMarkup(item.text))
        .join('\n')
        .replaceAll(/<\/?\d+\/?>/g, '')
        .slice(-600)
      try {
        const texts = await translatePart(part, { title, before, to, token })
        return part.map(
          ({ key, hash }, i) => [key, { hash, text: texts[i] }] as const
        )
      } catch (err) {
        console.warn('translation error', postId, err.message)
        return null
      }
    })
  )

  // what is gone from the post is dropped
  const translation: PostTranslation = {
    ...Object.fromEntries(
      items
        .filter(({ key }) => old[key])
        .map(({ key }) => [key, old[key]] as const)
    ),
    ...Object.fromEntries(results.flatMap((result) => result ?? []))
  }
  const failed = results.filter((result) => !result).length

  // the first translation is shown once it is whole
  if (Object.keys(old).length || !failed) {
    await storage().set(getKey(postId, to), translation, { ttl: maxAge })
  }
  return { translated: parts.length - failed, failed }
}

/** Puts the translation in place of the text of a post. */
export function applyTranslation(
  postId: string,
  recordMap: ExtendedRecordMap,
  translation: PostTranslation
): ExtendedRecordMap {
  const block = { ...recordMap.block }
  for (const { key, blockId, property } of getTextItems(postId, recordMap)) {
    const text = translation[key]?.text
    const original = getBlockValue(block[blockId]) as Block
    if (!text) continue
    block[blockId] = {
      role: 'reader',
      value: {
        ...original,
        properties: { ...original.properties, [property]: text }
      } as Block
    }
  }
  return { ...recordMap, block }
}

/** Whether nobody else is translating; says so to others for a minute. */
export async function startWork(): Promise<boolean> {
  if (await storage().get('work')) return false
  await storage().set('work', true, { ttl: 60 })
  return true
}

/** Lets the next one start, after a pause if the service did not work. */
export async function endWork(isFailed: boolean): Promise<void> {
  await (isFailed
    ? storage().set('work', true, { ttl: 10 * 60 })
    : storage().delete('work'))
}

/**
 * Has the site look for texts to translate, without waiting for it: that goes
 * on by itself once the request has arrived.
 */
export async function requestTranslations(): Promise<void> {
  if (isDev) return
  const site = process.env.VERCEL_ENV === 'production' ? host : apiHost
  await fetch(`${site}/api/translate-posts`, {
    method: 'POST',
    signal: AbortSignal.timeout(1500)
  }).catch(() => null)
}
