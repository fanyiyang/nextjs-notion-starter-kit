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
import {
  getGlosses,
  getTextItems,
  splitTextItems,
  type TextItem
} from './translation-parts'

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
const storage = () => getCache({ namespace: 'translations-test-3' })
const getKey = (postId: string, to: Language) => `${postId} ${to}`
// a first translation that is not whole yet
const getDraftKey = (postId: string, to: Language) => `${postId} ${to} draft`

// as many requests as the translation service takes in a minute
const partsAtOnce = 5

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

/** The pieces of a post that its translation is made of. */
function getItems(
  postId: string,
  recordMap: ExtendedRecordMap,
  to: Language
): TextItem[] {
  const items = getTextItems(postId, recordMap)
  const glosses = getGlosses(items, to)
  return items.filter((item) => !glosses.has(item.blockId))
}

/** Whether every piece of the post has been translated as it reads now. */
export function isUpToDate(
  postId: string,
  recordMap: ExtendedRecordMap,
  to: Language,
  translation: PostTranslation | undefined
): boolean {
  return getItems(postId, recordMap, to).every(
    ({ key, hash }) => translation?.[key]?.hash === hash
  )
}

/**
 * Translates what is new or changed in a post, up to a few parts, and keeps
 * it. The rest stays as it was, for the next time.
 */
export async function updatePostTranslation(
  postId: string,
  recordMap: ExtendedRecordMap,
  to: Language,
  token?: string
): Promise<{ translated: number; missing: number; failed: number }> {
  const items = getItems(postId, recordMap, to)
  const shown = await getPostTranslation(postId, to)
  const old =
    shown ??
    ((await storage().get(getDraftKey(postId, to))) as PostTranslation) ??
    {}

  // what is gone from the post is dropped
  const translation: PostTranslation = Object.fromEntries(
    items.filter(({ key }) => old[key]).map(({ key }) => [key, old[key]])
  )
  const parts = splitTextItems(
    items.filter(({ key, hash }) => old[key]?.hash !== hash)
  )
  const title = items
    .find(({ blockId }) => blockId === postId)
    ?.text.map(([text]) => text)
    .join('')

  const batch = parts.slice(0, partsAtOnce)
  const results = await Promise.all(
    batch.map(async (part) => {
      const start = items.indexOf(part[0])
      const before = items
        .slice(Math.max(0, start - 3), start)
        .map((item) => toMarkup(item.text))
        .join('\n')
        .replaceAll(/<\/?\d+\/?>/g, '')
        .slice(-600)
      try {
        const texts = await translatePart(part, { title, before, to, token })
        for (const [i, { key, hash }] of part.entries()) {
          translation[key] = { hash, text: texts[i] }
        }
        return true
      } catch (err) {
        console.warn('translation error', postId, err.message)
        return false
      }
    })
  )

  // the first translation is shown once it is whole
  const isWhole = items.every(({ key }) => translation[key])
  await storage().set(
    shown || isWhole ? getKey(postId, to) : getDraftKey(postId, to),
    translation,
    { ttl: maxAge }
  )

  const failed = results.filter((isDone) => !isDone).length
  return {
    translated: batch.length - failed,
    missing: parts.length - batch.length + failed,
    failed
  }
}

/** Puts the translation in place of the text of a post. */
export function applyTranslation(
  postId: string,
  recordMap: ExtendedRecordMap,
  to: Language,
  translation: PostTranslation
): ExtendedRecordMap {
  const block = { ...recordMap.block }
  const items = getTextItems(postId, recordMap)
  for (const id of getGlosses(items, to)) {
    delete block[id]
  }
  for (const { key, blockId, property } of items) {
    if (!block[blockId]) continue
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

/**
 * Whether a post can be translated now: a minute after the last one, for the
 * service takes a few requests a minute, and an hour after it went wrong.
 */
export async function startWork(postId: string): Promise<boolean> {
  if ((await storage().get('work')) || (await storage().get(`${postId} wait`)))
    return false
  await storage().set('work', true, { ttl: 60 })
  return true
}

/** Leaves a post alone for an hour, so that the others get their turn. */
export async function setAside(postId: string): Promise<void> {
  await storage().set(`${postId} wait`, true, { ttl: 60 * 60 })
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
