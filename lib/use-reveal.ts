import * as React from 'react'

/**
 * Fades blocks of a Notion page in as they scroll into view.
 *
 * Only blocks below the fold are hidden, and only once the page has loaded, so
 * nothing flickers and the text is all there without JavaScript.
 */
export function useReveal(pageId?: string) {
  React.useEffect(() => {
    if (
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const blocks = Array.from(
      document.querySelectorAll<HTMLElement>('.notion-page-content-inner > *')
    ).filter((el) => el.getBoundingClientRect().top > window.innerHeight)

    const show = (el: HTMLElement) => {
      el.dataset.reveal = 'shown'
      observer.unobserve(el)
    }
    const showAll = () => {
      for (const el of blocks) show(el)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) show(entry.target as HTMLElement)
        }
      },
      // wait until a block is a little way in, so that the fade can be seen
      { rootMargin: '0px 0px -40px 0px' }
    )

    for (const el of blocks) {
      el.dataset.reveal = 'waiting'
      observer.observe(el)
    }

    window.addEventListener('beforeprint', showAll)
    return () => {
      window.removeEventListener('beforeprint', showAll)
      showAll()
      observer.disconnect()
    }
  }, [pageId])
}
