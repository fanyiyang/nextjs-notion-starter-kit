import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue } from 'notion-utils'
import * as React from 'react'

import { type TextByBlock } from './translation-parts'

/** What a page needs to have a post translated on demand. */
export interface TranslationSource {
  postId: string
  editedTime: number
  parts: number
}

export interface MachineTranslation {
  state: 'off' | 'loading' | 'on' | 'failed'
  /** shows the translation, or the original again */
  toggle: () => void
}

/**
 * Lets the reader have a post translated by a machine. Returns the page to
 * show, which is the original until the whole translation has arrived.
 */
export function useMachineTranslation(
  recordMap: ExtendedRecordMap,
  source: TranslationSource | null
): { recordMap: ExtendedRecordMap; translation: MachineTranslation | null } {
  const [state, setState] = React.useState<MachineTranslation['state']>('off')
  const [texts, setTexts] = React.useState<TextByBlock | null>(null)
  const key = source && `${source.postId} ${source.editedTime}`
  const currentKey = React.useRef(key)

  // another page, or another version of this one
  React.useEffect(() => {
    currentKey.current = key
    setState('off')
    setTexts(null)
  }, [key])

  const toggle = React.useCallback(async () => {
    if (state === 'loading') return
    if (state === 'on') return setState('off')
    if (texts) return setState('on')

    setState('loading')
    let newTexts: TextByBlock | null = null
    try {
      newTexts = await fetchTranslation(source)
    } catch (err) {
      console.warn('translation error', err)
    }

    // the reader may have moved on to another page
    if (currentKey.current !== key) return
    setTexts(newTexts)
    setState(newTexts ? 'on' : 'failed')
  }, [state, texts, source, key])

  const translatedMap = React.useMemo(
    () => texts && replaceTexts(recordMap, texts),
    [recordMap, texts]
  )

  return {
    recordMap: state === 'on' && translatedMap ? translatedMap : recordMap,
    translation: source ? { state, toggle } : null
  }
}

async function fetchTranslation(
  source: TranslationSource
): Promise<TextByBlock> {
  const parts = await Promise.all(
    Array.from({ length: source.parts }, async (_, part) => {
      const url = `/api/translate?post=${source.postId}&edited=${source.editedTime}&part=${part}`
      // a second try gets past a hiccup of the service
      let response = await fetch(url)
      if (response.status >= 500) response = await fetch(url)
      if (!response.ok) throw new Error(`part ${part}: ${response.status}`)
      return response.json() as Promise<TextByBlock>
    })
  )

  const texts: TextByBlock = {}
  for (const part of parts) {
    for (const [blockId, properties] of Object.entries(part)) {
      texts[blockId] = { ...texts[blockId], ...properties }
    }
  }
  return texts
}

function replaceTexts(
  recordMap: ExtendedRecordMap,
  texts: TextByBlock
): ExtendedRecordMap {
  const block = { ...recordMap.block }
  for (const [id, properties] of Object.entries(texts)) {
    const original = getBlockValue(block[id]) as Block
    if (!original) continue
    block[id] = {
      role: 'reader',
      value: {
        ...original,
        properties: {
          ...(original.properties as Record<string, Decoration[]>),
          ...properties
        }
      } as Block
    }
  }
  return { ...recordMap, block }
}
