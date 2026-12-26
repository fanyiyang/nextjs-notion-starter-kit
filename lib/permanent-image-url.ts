// wide enough for a photo to be sharp in the text column of a post
const photoWidth = '1420'

/**
 * The lasting address of a file that was uploaded to a public Notion page.
 *
 * Notion signs the links to such files for a few hours only, while a page of
 * the site stays as it was built until somebody visits it: the first visitor
 * after a quiet night got a photo whose link had run out. The lasting address
 * has Notion sign a new link on each visit, and convert the photo as well, so
 * that HEIC shows in every browser.
 *
 * Returns undefined for any other URL.
 */
export function getPermanentImageUrl(
  url: string,
  block?: { type?: string }
): string | undefined {
  if (!url.startsWith('https://file.notion.com/f/')) {
    return undefined
  }

  const signed = new URL(url)
  // /f/f/<space>/<file>/<name>
  const [spaceId, fileId, name] = signed.pathname.split('/').slice(3)
  const id = signed.searchParams.get('id')
  if (!spaceId || !fileId || !name || !id) {
    return undefined
  }

  const source = `attachment:${fileId}:${decodeURIComponent(name)}`
  const permanent = new URL(
    `https://www.notion.so/image/${encodeURIComponent(source)}`
  )
  permanent.searchParams.set(
    'table',
    signed.searchParams.get('table') ?? 'block'
  )
  permanent.searchParams.set('id', id)
  permanent.searchParams.set('spaceId', spaceId)
  if (block?.type === 'image') {
    permanent.searchParams.set('width', photoWidth)
  }
  permanent.searchParams.set('cache', 'v2')
  return permanent.toString()
}
