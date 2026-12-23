import { NotionPage } from '@/components/NotionPage'
import { omitBlogDatabase, omitHomepagePhotoPage } from '@/lib/blog-database'
import { domain } from '@/lib/config'
import { resolveNotionPage } from '@/lib/resolve-notion-page'

// the root Notion page, which was the homepage before the blog index
export const getStaticProps = async () => {
  try {
    const props = await resolveNotionPage(domain)

    if ('recordMap' in props && props.recordMap) {
      props.recordMap = omitBlogDatabase(props.recordMap)
      omitHomepagePhotoPage(props.recordMap)
    }

    return { props, revalidate: 10 }
  } catch (err) {
    console.error('page error', domain, err)

    // we don't want to publish the error version of this page, so
    // let next.js know explicitly that incremental SSG failed
    throw err
  }
}

export default function MorePage(props) {
  return <NotionPage {...props} />
}
