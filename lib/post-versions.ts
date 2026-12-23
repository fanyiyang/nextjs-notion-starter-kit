import { type ExtendedRecordMap, type PageBlock } from 'notion-types'
import { getBlockTitle, getBlockValue, uuidToId } from 'notion-utils'
import pMap from 'p-map'

import type * as types from './types'
import { type BlogPost, getBlogPosts } from './get-blog-posts'
import { getPage } from './notion'
import { getTextLanguage, type Language } from './text-language'
import { isTranslationEnabled } from './translate-part'
import { getTranslationParts } from './translation-parts'

/** One language of a post. */
export interface PostVersion {
  language: Language
  path: string
}

export interface PostWithVersions extends BlogPost {
  /** the post as it was written first, then its translation if it has one */
  versions: PostVersion[]
}

/**
 * A post's translation is a page inside the post's own Notion page, with its
 * title in the other language.
 */
export function findTranslation(
  postId: string,
  recordMap: ExtendedRecordMap
): PageBlock | undefined {
  const post = getBlockValue(recordMap.block[postId])
  const language = getTextLanguage(getBlockTitle(post, recordMap))

  return (post?.content ?? [])
    .map((id) => getBlockValue(recordMap.block[id]) as PageBlock)
    .find((block) => {
      const title =
        block?.type === 'page' &&
        block.alive !== false &&
        block.parent_id === postId &&
        getBlockTitle(block, recordMap)
      return title && getTextLanguage(title) !== language
    })
}

function getVersions(
  post: BlogPost,
  recordMap: ExtendedRecordMap
): PostVersion[] {
  const versions: PostVersion[] = [
    { language: getTextLanguage(post.title), path: post.path }
  ]

  const translation = findTranslation(post.id, recordMap)
  if (translation) {
    const language = getTextLanguage(getBlockTitle(translation, recordMap))
    versions.push({ language, path: `${post.path}/${language}` })
  }

  return versions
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
  return pMap(
    posts,
    async (post) => {
      const key = JSON.stringify([post.path, post.title, post.editedTime])
      const cached = versionsCache.get(post.id)
      if (cached?.key === key && cached.expires > Date.now()) {
        return { ...post, versions: cached.versions }
      }

      try {
        const versions = getVersions(post, await getPage(post.id))
        versionsCache.set(post.id, {
          key,
          expires: Date.now() + 10 * 60 * 1000,
          versions
        })
        return { ...post, versions }
      } catch (err) {
        // the list matters more than the links to translations
        console.warn('error looking for a translation', post.id, err.message)
        return { ...post, versions: cached?.versions ?? [] }
      }
    },
    { concurrency: 4 }
  )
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

  const versions = getVersions(post, recordMap)
  const translation = findTranslation(post.id, recordMap)
  const page = getBlockValue(recordMap.block[post.id]) as PageBlock

  if (!language) {
    if (translation) {
      // it has an address of its own, so the post does not show a link to it
      page.content = page.content.filter((id) => id !== translation.id)
    } else if (isTranslationEnabled()) {
      return {
        ...props,
        versions,
        translationSource: {
          postId: post.id,
          editedTime: post.editedTime,
          parts: getTranslationParts(post.id, recordMap).length
        }
      }
    }
    return { ...props, versions }
  }

  if (!translation || versions[1].language !== language) {
    return undefined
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
    versions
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
  return findTranslation(post.id, postMap)?.id === page.id
    ? encodeURI(getVersions(post, postMap)[1].path)
    : undefined
}
