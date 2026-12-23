import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue, getTextContent } from 'notion-utils'

/** One note at the end of a post. */
export interface Footnote {
  number: number
  text: Decoration[]
  /** how many places in the post point to it */
  references: number
}

export interface Footnotes {
  /** the heading the author gave the notes, if there is one */
  heading: string | null
  notes: Footnote[]
}

// [^1], or any word in place of the number
const mark = /\[\^([^\s[\]]+)]/g
const definition = /^\s*\[\^([^\s[\]]+)][:：]\s*/

const separators = new Set([
  'header',
  'sub_header',
  'sub_sub_header',
  'header_4',
  'divider'
])

/**
 * Turns footnotes as Markdown has them into numbered links and a list of notes.
 * In the text, [^1] is where the number goes; a paragraph that starts with
 * "[^1]:" is the note, wherever it is on the page. Notes are numbered by where
 * they are first mentioned.
 */
export function extractFootnotes(
  postId: string,
  recordMap: ExtendedRecordMap
): { recordMap: ExtendedRecordMap; footnotes: Footnotes | null } {
  const root = getBlockValue(recordMap.block[postId]) as Block
  const blocks = getBlocks(root, recordMap)

  const definitions = new Map<string, { id: string; text: Decoration[] }>()
  for (const { id, properties } of blocks) {
    const text = properties?.title as Decoration[] | undefined
    const match = definition.exec(text?.[0]?.[0] ?? '')
    if (match && !definitions.has(match[1])) {
      const [[first, ...formats], ...rest] = text
      definitions.set(match[1], {
        id,
        text: [
          [first.slice(match[0].length), ...formats] as Decoration,
          ...rest
        ].filter(([content]) => content)
      })
    }
  }
  if (!definitions.size) {
    return { recordMap, footnotes: null }
  }

  const hidden = new Set([...definitions.values()].map(({ id }) => id))
  const heading = hideHeading(root, recordMap, hidden)

  const notes = new Map<string, Footnote>()
  const addNote = (label: string) => {
    const note = notes.get(label) ?? {
      number: notes.size + 1,
      text: definitions.get(label).text,
      references: 0
    }
    notes.set(label, note)
    return note
  }

  const block = { ...recordMap.block }
  for (const original of blocks) {
    if (hidden.has(original.id)) continue

    const properties: Record<string, Decoration[]> = {}
    for (const [name, text] of Object.entries(original.properties ?? {})) {
      properties[name] =
        original.type !== 'code' && Array.isArray(text)
          ? (text as Decoration[]).flatMap((run) =>
              linkMarks(run, (label) =>
                definitions.has(label) ? addNote(label) : null
              )
            )
          : (text as Decoration[])
    }

    block[original.id] = {
      role: 'reader',
      value: {
        ...original,
        properties,
        content: original.content?.filter((id) => !hidden.has(id))
      } as Block
    }
  }

  // notes that nothing points to come last
  for (const label of definitions.keys()) addNote(label)

  return {
    recordMap: { ...recordMap, block },
    footnotes: { heading, notes: [...notes.values()] }
  }
}

/** The post and what is in it from top to bottom, other pages left out. */
function getBlocks(
  block: Block | undefined,
  recordMap: ExtendedRecordMap,
  isRoot = true
): Block[] {
  if (!block || (!isRoot && block.type === 'page')) return []
  return [
    block,
    ...(block.content ?? []).flatMap((id) =>
      getBlocks(getBlockValue(recordMap.block[id]) as Block, recordMap, false)
    )
  ]
}

/** Splits a run of text at its marks, and turns those into links to notes. */
function linkMarks(
  run: Decoration,
  getNote: (label: string) => Footnote | null
): Decoration[] {
  const [content, formats] = run
  if (!content?.includes('[^')) return [run]

  const runs: Decoration[] = []
  let end = 0
  for (const match of content.matchAll(mark)) {
    const note = getNote(match[1])
    if (!note) continue

    note.references++
    // the space people leave before a mark would push the number away
    const before = content.slice(end, match.index).trimEnd()
    if (before) runs.push(formats ? [before, formats] : [before])
    runs.push([
      String(note.number),
      [['a', getReferenceHref(note.number, note.references)]]
    ] as Decoration)
    end = match.index + match[0].length
  }

  const after = content.slice(end)
  if (after) runs.push(formats ? [after, formats] : [after])
  return runs
}

/**
 * When the notes close the post, the heading or line right above them goes too,
 * since the list of notes brings its own.
 */
function hideHeading(
  root: Block,
  recordMap: ExtendedRecordMap,
  hidden: Set<string>
): string | null {
  const rest = (root.content ?? []).filter((id) => {
    const block = getBlockValue(recordMap.block[id]) as Block
    const isEmpty =
      block?.type === 'text' && !getTextContent(block.properties?.title)
    return block && block.type !== 'page' && !hidden.has(id) && !isEmpty
  })

  let heading: string | null = null
  for (let id = rest.pop(); id; id = rest.pop()) {
    const block = getBlockValue(recordMap.block[id]) as Block
    if (!separators.has(block.type) || (heading && block.type !== 'divider')) {
      break
    }
    hidden.add(id)
    heading ||= getTextContent(block.properties?.title) || null
  }
  return heading
}

// Notion links can't hold data of their own, so the address says which note
// and which of its marks this is
function getReferenceHref(number: number, reference: number): string {
  return `#note-${number}-from-${reference}`
}

/** Reads back an address made by `getReferenceHref`. */
export function parseReferenceHref(
  href?: string
): { number: number; reference: number } | null {
  const match = /^#note-(\d+)-from-(\d+)$/.exec(href ?? '')
  return match && { number: Number(match[1]), reference: Number(match[2]) }
}
