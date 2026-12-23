// fonts: Latin text, titles, and Chinese where the system has no Songti
import '@fontsource-variable/eb-garamond/index.css'
import '@fontsource-variable/eb-garamond/wght-italic.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource-variable/noto-serif-sc/index.css'
// used for rendering equations (optional)
import 'katex/dist/katex.min.css'
// used for code syntax highlighting (optional)
import 'prismjs/themes/prism-coy.css'
// core styles shared by all of react-notion-x (required)
import 'react-notion-x/src/styles.css'
// global styles shared across the entire site
import 'styles/global.css'
// this might be better for dark mode
// import 'prismjs/themes/prism-okaidia.css'
// global style overrides for notion
import 'styles/notion.css'
// global style overrides for prism theme (optional)
import 'styles/prism-theme.css'
// the site's own colors, type, spacing and motion; keep this last
import 'styles/theme.css'

import type { AppProps } from 'next/app'
import { Analytics } from '@vercel/analytics/next'
import * as Fathom from 'fathom-client'
import { useRouter } from 'next/router'
import posthog from 'posthog-js'
import * as React from 'react'

import { bootstrap } from '@/lib/bootstrap-client'
import {
  fathomConfig,
  fathomId,
  isServer,
  posthogConfig,
  posthogId
} from '@/lib/config'

if (!isServer) {
  bootstrap()
}

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter()

  React.useEffect(() => {
    function onRouteChangeComplete() {
      if (fathomId) {
        Fathom.trackPageview()
      }

      if (posthogId) {
        posthog.capture('$pageview')
      }
    }

    if (fathomId) {
      Fathom.load(fathomId, fathomConfig)
    }

    if (posthogId) {
      posthog.init(posthogId, posthogConfig)
    }

    router.events.on('routeChangeComplete', onRouteChangeComplete)

    return () => {
      router.events.off('routeChangeComplete', onRouteChangeComplete)
    }
  }, [router.events])

  // dim the page being left until the next one is ready
  React.useEffect(() => {
    const setLeaving = (isLeaving: boolean) =>
      document.documentElement.classList.toggle('is-leaving', isLeaving)
    const onStart = (_url: string, { shallow }: { shallow: boolean }) =>
      setLeaving(!shallow)
    const onEnd = () => setLeaving(false)

    router.events.on('routeChangeStart', onStart)
    router.events.on('routeChangeComplete', onEnd)
    router.events.on('routeChangeError', onEnd)

    return () => {
      router.events.off('routeChangeStart', onStart)
      router.events.off('routeChangeComplete', onEnd)
      router.events.off('routeChangeError', onEnd)
    }
  }, [router.events])

  return (
    <>
      <Component {...pageProps} />
      {/* counts visits, for the Analytics tab of the project on Vercel */}
      <Analytics />
    </>
  )
}
