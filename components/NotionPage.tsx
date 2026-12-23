import cs from 'classnames'
import dynamic from 'next/dynamic'
import Image from 'next/legacy/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { type PageBlock } from 'notion-types'
import { getBlockTitle, getBlockValue, getPageProperty } from 'notion-utils'
import * as React from 'react'
import BodyClassName from 'react-body-classname'
import { type NotionComponents, NotionRenderer } from 'react-notion-x'
import TweetEmbed from 'react-tweet-embed'
import { useSearchParam } from 'react-use'

import type * as types from '@/lib/types'
import * as config from '@/lib/config'
import { extractFootnotes } from '@/lib/footnotes'
import { getPageFavicon } from '@/lib/get-page-favicon'
import { mapImageUrl } from '@/lib/map-image-url'
import { getCanonicalPageUrl, mapPageUrl } from '@/lib/map-page-url'
import { hideSubtitle } from '@/lib/post-title'
import { searchNotion } from '@/lib/search-notion'
import { getOtherLanguage, getTextLanguage } from '@/lib/text-language'
import { useDarkMode } from '@/lib/use-dark-mode'
import { useMachineTranslation } from '@/lib/use-machine-translation'
import { useReveal } from '@/lib/use-reveal'

import { Footer } from './Footer'
import { FootnoteList, FootnotesContext, NotionLink } from './Footnotes'
import { Loading } from './Loading'
import { Page404 } from './Page404'
import { PageHead } from './PageHead'
import {
  PostLanguageContext,
  PostMeta,
  PostTitleContext,
  PostVersionsContext,
  TranslationContext
} from './PostMeta'
import { SiteHeader } from './SiteHeader'
import styles from './styles.module.css'

// -----------------------------------------------------------------------------
// dynamic imports for optional components
// -----------------------------------------------------------------------------

const Code = dynamic(() =>
  import('react-notion-x/build/third-party/code').then(async (m) => {
    // add / remove any prism syntaxes here
    await Promise.allSettled([
      import('prismjs/components/prism-markup-templating.js'),
      import('prismjs/components/prism-markup.js'),
      import('prismjs/components/prism-bash.js'),
      import('prismjs/components/prism-c.js'),
      import('prismjs/components/prism-cpp.js'),
      import('prismjs/components/prism-csharp.js'),
      import('prismjs/components/prism-docker.js'),
      import('prismjs/components/prism-java.js'),
      import('prismjs/components/prism-js-templates.js'),
      import('prismjs/components/prism-coffeescript.js'),
      import('prismjs/components/prism-diff.js'),
      import('prismjs/components/prism-git.js'),
      import('prismjs/components/prism-go.js'),
      import('prismjs/components/prism-graphql.js'),
      import('prismjs/components/prism-handlebars.js'),
      import('prismjs/components/prism-less.js'),
      import('prismjs/components/prism-makefile.js'),
      import('prismjs/components/prism-markdown.js'),
      import('prismjs/components/prism-objectivec.js'),
      import('prismjs/components/prism-ocaml.js'),
      import('prismjs/components/prism-python.js'),
      import('prismjs/components/prism-reason.js'),
      import('prismjs/components/prism-rust.js'),
      import('prismjs/components/prism-sass.js'),
      import('prismjs/components/prism-scss.js'),
      import('prismjs/components/prism-solidity.js'),
      import('prismjs/components/prism-sql.js'),
      import('prismjs/components/prism-stylus.js'),
      import('prismjs/components/prism-swift.js'),
      import('prismjs/components/prism-wasm.js'),
      import('prismjs/components/prism-yaml.js')
    ])
    return m.Code
  })
)

const NotionCollection = dynamic(() =>
  import('react-notion-x/build/third-party/collection').then(
    (m) => m.Collection
  )
)

// react-notion-x uses this both for databases and, at the top of a page that
// belongs to one, for the table of the page's properties
function Collection(props: React.ComponentProps<typeof NotionCollection>) {
  return props.block.type === 'page' ? (
    <PostMeta block={props.block as PageBlock} />
  ) : (
    <NotionCollection {...props} />
  )
}
const Equation = dynamic(() =>
  import('react-notion-x/build/third-party/equation').then((m) => m.Equation)
)
const Pdf = dynamic(
  () => import('react-notion-x/build/third-party/pdf').then((m) => m.Pdf),
  {
    ssr: false
  }
)
const Modal = dynamic(
  () =>
    import('react-notion-x/build/third-party/modal').then((m) => {
      m.Modal.setAppElement('.notion-viewport')
      return m.Modal
    }),
  {
    ssr: false
  }
)

function Tweet({ id }: { id: string }) {
  return <TweetEmbed tweetId={id} />
}

export function NotionPage({
  site,
  recordMap: originalRecordMap,
  error,
  pageId,
  versions,
  language: originalLanguage,
  translationSource
}: types.PageProps) {
  const router = useRouter()
  const lite = useSearchParam('lite')
  const { recordMap: textRecordMap, translation } = useMachineTranslation(
    originalRecordMap,
    translationSource ?? null
  )
  const { recordMap, footnotes } = React.useMemo(
    () =>
      textRecordMap?.block
        ? extractFootnotes(Object.keys(textRecordMap.block)[0], textRecordMap)
        : { recordMap: textRecordMap, footnotes: null },
    [textRecordMap]
  )

  const components = React.useMemo<Partial<NotionComponents>>(
    () => ({
      nextLegacyImage: Image,
      nextLink: Link,
      Code,
      Collection,
      Equation,
      Pdf,
      Modal,
      Tweet,
      Link: NotionLink,
      Header: SiteHeader
    }),
    []
  )

  // lite mode is for oembed
  const isLiteMode = lite === 'true'

  const { isDarkMode } = useDarkMode()

  // the subtitle has a line of its own, in PostMeta
  const isPost = !!versions?.length
  const shownRecordMap = React.useMemo(
    () =>
      isPost && recordMap?.block
        ? hideSubtitle(Object.keys(recordMap.block)[0]!, recordMap)
        : recordMap,
    [isPost, recordMap]
  )

  const siteMapPageUrl = React.useMemo(() => {
    const params: any = {}
    if (lite) params.lite = lite

    const searchParams = new URLSearchParams(params)
    return mapPageUrl(site, recordMap, searchParams)
  }, [site, recordMap, lite])

  const keys = Object.keys(recordMap?.block || {})
  const block = getBlockValue(recordMap?.block?.[keys[0]])

  // a machine translation comes in like a page of its own
  const pageKey = translation?.state === 'on' ? `${pageId}-translated` : pageId

  useReveal(pageKey)

  const footer = React.useMemo(() => <Footer />, [])

  if (router.isFallback) {
    return <Loading />
  }

  if (error || !site || !block) {
    return <Page404 site={site} pageId={pageId} error={error} />
  }

  const title = getBlockTitle(block, recordMap) || site.name
  const titleLanguage = getTextLanguage(title)
  const language = !originalLanguage
    ? titleLanguage
    : translation?.state === 'on'
      ? getOtherLanguage(originalLanguage)
      : originalLanguage

  console.log('notion page', {
    isDev: config.isDev,
    title,
    pageId,
    rootNotionPageId: site.rootNotionPageId,
    recordMap
  })

  if (!config.isServer) {
    // add important objects to the window global for easy debugging
    const g = window as any
    g.pageId = pageId
    g.recordMap = recordMap
    g.block = block
  }

  // the root Notion page lives at /more; the homepage is the blog index
  const version = versions?.find((version) => version.language === language)
  const canonicalPageUrl =
    !config.isDev &&
    (pageId === site.rootNotionPageId
      ? `https://${site.domain}/more`
      : version
        ? `https://${site.domain}${version.path}`
        : getCanonicalPageUrl(site, recordMap)(pageId))

  const socialImage = mapImageUrl(
    getPageProperty<string>('Social Image', block, recordMap) ||
      (block as PageBlock).format?.page_cover ||
      config.defaultPageCover,
    block
  )

  const socialDescription =
    getPageProperty<string>('Description', block, recordMap) ||
    config.description

  const favicon = getPageFavicon(block, recordMap)

  return (
    <>
      <PageHead
        pageId={pageId}
        site={site}
        title={title}
        description={socialDescription}
        image={socialImage}
        url={canonicalPageUrl}
        favicon={favicon}
        versions={versions}
      />

      {isLiteMode && <BodyClassName className='notion-lite' />}
      {isDarkMode && <BodyClassName className='dark-mode' />}

      <div
        key={pageKey}
        lang={language}
        className={cs(titleLanguage === 'en' && 'english-title')}
      >
        <PostLanguageContext.Provider value={language}>
          <PostTitleContext.Provider value={title}>
            <PostVersionsContext.Provider value={versions ?? []}>
              <TranslationContext.Provider value={translation}>
                <FootnotesContext.Provider value={footnotes}>
                  <NotionRenderer
                    bodyClassName={cs(
                      styles.notion,
                      pageId === site.rootNotionPageId && 'index-page'
                    )}
                    darkMode={isDarkMode}
                    components={components}
                    recordMap={shownRecordMap}
                    rootPageId={site.rootNotionPageId}
                    rootDomain={site.domain}
                    fullPage={!isLiteMode}
                    previewImages={!!recordMap.preview_images}
                    showCollectionViewDropdown={false}
                    defaultPageIcon={config.defaultPageIcon}
                    defaultPageCover={config.defaultPageCover}
                    defaultPageCoverPosition={config.defaultPageCoverPosition}
                    mapPageUrl={siteMapPageUrl}
                    mapImageUrl={mapImageUrl}
                    searchNotion={config.isSearchEnabled ? searchNotion : null}
                    footer={footer}
                    pageFooter={
                      footnotes && (
                        <FootnoteList
                          footnotes={footnotes}
                          language={language}
                        />
                      )
                    }
                  />
                </FootnotesContext.Provider>
              </TranslationContext.Provider>
            </PostVersionsContext.Provider>
          </PostTitleContext.Provider>
        </PostLanguageContext.Provider>
      </div>
    </>
  )
}
