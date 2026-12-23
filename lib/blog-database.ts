import { type ExtendedRecordMap } from 'notion-types'
import { getBlockValue, parsePageId } from 'notion-utils'

import { blogDatabaseId } from './config'

/** Whether a Notion ID, with or without dashes, is the blog database's. */
export function isBlogDatabase(id?: string): boolean {
  return !!blogDatabaseId && parsePageId(id, { uuid: false }) === blogDatabaseId
}

/**
 * Takes the blog database out of a page that contains it. The homepage lists
 * its live posts, while the database itself also holds drafts.
 */
export function omitBlogDatabase(
  recordMap: ExtendedRecordMap
): ExtendedRecordMap {
  const databaseKey = Object.keys(recordMap.block).find((id) =>
    isBlogDatabase(id)
  )
  if (!databaseKey) {
    return recordMap
  }

  const database = getBlockValue(recordMap.block[databaseKey]) as {
    collection_id?: string
    format?: { collection_pointer?: { id?: string } }
  }
  const collectionId =
    database?.collection_id ?? database?.format?.collection_pointer?.id

  const block: ExtendedRecordMap['block'] = {}
  for (const [id, entry] of Object.entries(recordMap.block)) {
    const value = getBlockValue(entry)
    if (
      id === databaseKey ||
      (collectionId && value?.parent_id === collectionId)
    ) {
      continue
    }

    if (value?.content?.some((childId) => isBlogDatabase(childId))) {
      value.content = value.content.filter(
        (childId) => !isBlogDatabase(childId)
      )
    }
    block[id] = entry
  }

  const collection = { ...recordMap.collection }
  const collectionQuery = { ...recordMap.collection_query }
  if (collectionId) {
    delete collection[collectionId]
    delete collectionQuery[collectionId]
  }

  return {
    ...recordMap,
    block,
    collection,
    collection_query: collectionQuery
  }
}
