import { type Decoration } from 'notion-types'

/**
 * Notion keeps text as runs with their formatting, like
 * [['Read '], ['this', [['i'], ['h', 'yellow_background']]]].
 * A translator gets it as "Read <1>this</1>", with a number for each formatted
 * run, so that the formatting can move along with the words.
 */
export function toMarkup(text: Decoration[]): string {
  return text
    .map(([content, formats], i) => {
      if (!formats?.length) return escape(content)
      // equations and mentions hold no text to translate
      return isSymbol(content) ? `<${i}/>` : `<${i}>${escape(content)}</${i}>`
    })
    .join('')
}

/** Turns translated markup back into runs, with the formatting of the original. */
export function fromMarkup(
  markup: string,
  original: Decoration[]
): Decoration[] {
  const runs: Decoration[] = []
  const used = new Set<number>()

  const add = (content: string, i?: number) => {
    const formats = i === undefined ? undefined : original[i]?.[1]
    // a tag that is not in the original is dropped, its words are kept
    if (content) runs.push(formats ? [content, formats] : [content])
    if (i !== undefined) used.add(i)
  }

  let end = 0
  for (const match of markup.matchAll(/<(\d+)\/>|<(\d+)>([\S\s]*?)<\/\2>/g)) {
    add(unescape(markup.slice(end, match.index)))
    if (match[1]) {
      const i = Number(match[1])
      if (isSymbol(original[i]?.[0])) add(original[i][0], i)
    } else {
      add(unescape(match[3]), Number(match[2]))
    }
    end = match.index + match[0].length
  }
  add(unescape(markup.slice(end)))

  // an equation or a mention that got lost goes to the end
  for (const [i, [content]] of original.entries()) {
    if (isSymbol(content) && !used.has(i)) add(content, i)
  }

  return runs
}

function isSymbol(content?: string): boolean {
  return content === '⁍' || content === '‣'
}

// angle brackets of the text itself must not look like tags
function escape(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
}

function unescape(text: string): string {
  return text
    .replaceAll(/<\/?\d+\/?>/g, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
}
