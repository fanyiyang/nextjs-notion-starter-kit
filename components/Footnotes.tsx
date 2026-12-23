import cs from 'classnames'
import * as React from 'react'
import { Text } from 'react-notion-x'

import { type Footnotes, parseReferenceHref } from '@/lib/footnotes'
import { type Language } from '@/lib/text-language'

import styles from './Footnotes.module.css'

export const FootnotesContext = React.createContext<Footnotes | null>(null)

const headings: Record<Language, string> = { zh: '注释', en: 'Notes' }

/** The list of notes at the end of a post. */
export function FootnoteList({
  footnotes,
  language
}: {
  footnotes: Footnotes
  language: Language
}) {
  return (
    <section className={styles.footnotes} role='doc-endnotes'>
      <h2 className={styles.heading}>
        {footnotes.heading ?? headings[language]}
      </h2>

      <ol className={styles.list}>
        {footnotes.notes.map((note) => (
          <li key={note.number} id={`note-${note.number}`}>
            <Text value={note.text} block={undefined} />

            {Array.from({ length: note.references }, (_, i) => (
              <a
                key={i}
                href={`#ref-${note.number}-${i + 1}`}
                className={styles.back}
                aria-label={language === 'zh' ? '回到正文' : 'Back to the text'}
              >
                ↩&#xFE0E;
              </a>
            ))}
          </li>
        ))}
      </ol>
    </section>
  )
}

/**
 * Links in the text of a page. Those that point to a note are small raised
 * numbers that show the note when the mouse is over them.
 */
export function NotionLink(props: React.ComponentPropsWithoutRef<'a'>) {
  const footnotes = React.useContext(FootnotesContext)
  const reference = parseReferenceHref(props.href)
  const note =
    reference && footnotes?.notes.find((n) => n.number === reference.number)

  if (!note) {
    return <a target='_blank' rel='noopener noreferrer' {...props} />
  }

  return (
    <span className={styles.reference}>
      <a
        id={`ref-${note.number}-${reference.reference}`}
        href={`#note-${note.number}`}
        className={styles.number}
        role='doc-noteref'
      >
        {props.children}
      </a>
      <span className={cs(styles.preview)} aria-hidden>
        <Text value={note.text} block={undefined} />
      </span>
    </span>
  )
}
