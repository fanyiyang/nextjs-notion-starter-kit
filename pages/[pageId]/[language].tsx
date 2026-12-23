import { type GetStaticProps } from 'next'

import { NotionPage } from '@/components/NotionPage'
import { domain } from '@/lib/config'
import { getPostVersion } from '@/lib/post-versions'
import { resolveNotionPage } from '@/lib/resolve-notion-page'
import { type PageProps, type Params } from '@/lib/types'

// a post in its other language, like /my-post/en
export const getStaticProps: GetStaticProps<
  PageProps,
  Params & { language: string }
> = async (context) => {
  const { pageId, language } = context.params

  try {
    const props = await resolveNotionPage(domain, pageId)
    const translation =
      'recordMap' in props && !('error' in props && props.error)
        ? await getPostVersion(props, language)
        : undefined

    return translation
      ? { props: translation, revalidate: 10 }
      : { notFound: true, revalidate: 10 }
  } catch (err) {
    console.error('page error', domain, pageId, language, err)

    // we don't want to publish the error version of this page, so
    // let next.js know explicitly that incremental SSG failed
    throw err
  }
}

export async function getStaticPaths() {
  return { paths: [], fallback: 'blocking' }
}

export default function TranslationPage(props) {
  return <NotionPage {...props} />
}
