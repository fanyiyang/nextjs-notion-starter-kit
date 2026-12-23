import { type ExtendedRecordMap, type PageBlock } from 'notion-types'
import { getBlockTitle, getBlockValue, uuidToId } from 'notion-utils'
import pMap from 'p-map'

import type * as types from './types'
import { type BlogPost, getBlogPosts } from './get-blog-posts'
import { getPage } from './notion'
import {
  applyTranslation,
  getPostTranslation,
  isUpToDate,
  requestTranslations
} from './post-translation'
import {
  getMainLanguage,
  getOtherLanguage,
  getTextLanguage,
  type Language
} from './text-language'
import { getBodyText } from './translation-parts'

/** One language of a post. */
export interface PostVersion {
  language: Language
  path: string
  /** made by a machine, not by the author */
  isMachine?: boolean
}

export interface PostWithVersions extends BlogPost {
  /** the post as it was written first, then its translation if it has one */
  versions: PostVersion[]
}

/** What a post is written in, whatever the language of its title. */
export function getPostLanguage(
  postId: string,
  recordMap: ExtendedRecordMap
): Language {
  const text = getBodyText(postId, recordMap)
  return text.trim()
    ? getMainLanguage(text)
    : getTextLanguage(
        getBlockTitle(getBlockValue(recordMap.block[postId]), recordMap)
      )
}

/**
 * A post's translation is a page inside the post's own Notion page, with its
 * title in the other language or with the very title of the post.
 */
export function findTranslation(
  postId: string,
  recordMap: ExtendedRecordMap
): PageBlock | undefined {
  const post = getBlockValue(recordMap.block[postId])
  if (process.env.VERCEL_ENV === 'preview') return undefined
  const postTitle = getBlockTitle(post, recordMap)
  const language = getPostLanguage(postId, recordMap)

  return (post?.content ?? [])
    .map((id) => getBlockValue(recordMap.block[id]) as PageBlock)
    .find((block) => {
      const title =
        block?.type === 'page' &&
        block.alive !== false &&
        block.parent_id === postId &&
        getBlockTitle(block, recordMap)
      return (
        title && (title === postTitle || getTextLanguage(title) !== language)
      )
    })
}

/**
 * The languages of a post. A post without a translation of its own gets one
 * from a machine; that one may be missing or behind for a while.
 */
async function getVersions(
  post: BlogPost,
  recordMap: ExtendedRecordMap
): Promise<{ versions: PostVersion[]; isUpToDate: boolean }> {
  const language = getPostLanguage(post.id, recordMap)
  const other = getOtherLanguage(language)
  const original = { language, path: post.path }
  const translated = { language: other, path: `${post.path}/${other}` }

  if (findTranslation(post.id, recordMap)) {
    return { versions: [original, translated], isUpToDate: true }
  }

  const translation = await getPostTranslation(post.id, other)
  return {
    versions: translation
      ? [original, { ...translated, isMachine: true }]
      : [original],
    isUpToDate: isUpToDate(post.id, recordMap, translation)
  }
}

// looking for a translation takes a request to Notion for each post, so what
// was found is kept until the post is edited, or for ten minutes
const versionsCache = new Map<
  string,
  { key: string; expires: number; versions: PostVersion[] }
>()

/** Adds to each post the languages it can be read in. */
export async function addPostVersions(
  posts: BlogPost[]
): Promise<PostWithVersions[]> {
  let isWorkLeft = false
  const postsWithVersions = await pMap(
    posts,
    async (post) => {
      const key = JSON.stringify([post.path, post.title, post.editedTime])
      const cached = versionsCache.get(post.id)
      if (cached?.key === key && cached.expires > Date.now()) {
        return { ...post, versions: cached.versions }
      }

      try {
        const { versions, isUpToDate } = await getVersions(
          post,
          await getPage(post.id)
        )
        if (isUpToDate) {
          versionsCache.set(post.id, {
            key,
            expires: Date.now() + 10 * 60 * 1000,
            versions
          })
        } else {
          isWorkLeft = true
        }
        return { ...post, versions }
      } catch (err) {
        // the list matters more than the links to translations
        console.warn('error looking for a translation', post.id, err.message)
        return { ...post, versions: cached?.versions ?? [] }
      }
    },
    { concurrency: 4 }
  )

  if (isWorkLeft) await requestTranslations()
  return postsWithVersions
}

/**
 * Turns the page of a post into one of its languages; without a language, into
 * the one it was written in first. Returns undefined if there is no such
 * version. Pages that are not posts come back as they are.
 */
export async function getPostVersion(
  props: types.PageProps,
  language?: string
): Promise<types.PageProps | undefined> {
  const { pageId, recordMap } = props
  const post =
    recordMap &&
    (await getBlogPosts()).find(({ id }) => uuidToId(id) === uuidToId(pageId))
  if (!post) {
    return language ? undefined : props
  }

  const { versions, isUpToDate } = await getVersions(post, recordMap)
  if (!isUpToDate) await requestTranslations()

  const translation = findTranslation(post.id, recordMap)
  const page = getBlockValue(recordMap.block[post.id]) as PageBlock

  if (!language) {
    if (translation) {
      // it has an address of its own, so the post does not show a link to it
      page.content = page.content.filter((id) => id !== translation.id)
    }
    return { ...props, versions, language: versions[0].language }
  }

  if (versions[1]?.language !== language) {
    return undefined
  }

  if (!translation) {
    return {
      ...props,
      recordMap: applyTranslation(
        post.id,
        recordMap,
        await getPostTranslation(post.id, versions[1].language)
      ),
      versions,
      language: versions[1].language
    }
  }

  // give the translation the date and the other properties of the post
  const translated = await getPage(translation.id)
  const translatedPage = getBlockValue(
    translated.block[translation.id]
  ) as PageBlock
  Object.assign(translatedPage, {
    parent_id: page.parent_id,
    parent_table: page.parent_table,
    created_time: page.created_time,
    properties: { ...page.properties, title: translatedPage.properties?.title }
  })

  return {
    ...props,
    pageId: translation.id,
    recordMap: {
      ...translated,
      collection: { ...recordMap.collection, ...translated.collection }
    },
    versions,
    language: versions[1].language
  }
}

/** Where a page is shown if it is the translation of a live post. */
export async function getTranslationPath(
  props: types.PageProps
): Promise<string | undefined> {
  const { pageId, recordMap } = props
  const page = Object.values(recordMap?.block ?? {})
    .map((entry) => getBlockValue(entry))
    .find((block) => block && uuidToId(block.id) === uuidToId(pageId))
  if (page?.type !== 'page' || page.parent_table !== 'block') {
    return undefined
  }

  const post = (await getBlogPosts()).find(({ id }) => id === page.parent_id)
  if (!post) {
    return undefined
  }

  const postMap = await getPage(post.id)
  const { versions } = await getVersions(post, postMap)
  return findTranslation(post.id, postMap)?.id === page.id
    ? encodeURI(versions[1].path)
    : undefined
}
