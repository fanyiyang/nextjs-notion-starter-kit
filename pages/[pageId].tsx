import { type GetStaticProps } from 'next'

import { NotionPage } from '@/components/NotionPage'
import { isBlogDatabase, isHomepagePhotoPage } from '@/lib/blog-database'
import { domain } from '@/lib/config'
import { getPostVersion, getTranslationPath } from '@/lib/post-versions'
import { resolveNotionPage } from '@/lib/resolve-notion-page'
import { type PageProps, type Params } from '@/lib/types'

export const getStaticProps: GetStaticProps<PageProps, Params> = async (
  context
) => {
  const rawPageId = context.params.pageId as string

  try {
    const props = await resolveNotionPage(domain, rawPageId)

    if ('error' in props && props.error?.statusCode === 404) {
      // serve a real 404 (with the correct status code) instead of rendering
      // an error page with a 200
      return { notFound: true, revalidate: 10 }
    }

    if (
      'pageId' in props &&
      (isBlogDatabase(props.pageId) || isHomepagePhotoPage(props.pageId))
    ) {
      // the homepage is where the posts and the photo are shown
      return {
        redirect: { destination: '/', permanent: false },
        revalidate: 60
      }
    }

    // a translation is shown under the address of its post, like /my-post/en
    const translationPath = await getTranslationPath(props)
    if (translationPath) {
      return {
        redirect: { destination: translationPath, permanent: false },
        revalidate: 60
      }
    }

    return { props: await getPostVersion(props), revalidate: 10 }
  } catch (err) {
    console.error('page error', domain, rawPageId, err)

    // we don't want to publish the error version of this page, so
    // let next.js know explicitly that incremental SSG failed
    throw err
  }
}

export async function getStaticPaths() {
  // Pages are generated on-demand via ISR instead of being prerendered at
  // build time. Prerendering the full site map fires a burst of concurrent
  // requests at Notion's API, which rate-limits them (429) and fails the
  // whole build.
  return {
    paths: [],
    fallback: 'blocking'
  }
}

export default function NotionDomainDynamicPage(props) {
  return <NotionPage {...props} />
}
