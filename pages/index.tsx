import { BlogIndex } from '@/components/BlogIndex'
import { blogDatabaseId, domain, site } from '@/lib/config'
import { type BlogPost, getBlogPosts } from '@/lib/get-blog-posts'

// placeholder entries so that the layout can be reviewed on a preview deploy
// before the blog database exists; never shown in production
const samplePosts: BlogPost[] = [
  {
    id: 's1',
    title: '示例文章：中文标题',
    path: '/sample/zh',
    date: Date.UTC(2026, 11, 22)
  },
  {
    id: 's2',
    title: 'Sample post with an English title',
    path: '/sample/en',
    date: Date.UTC(2026, 11, 22)
  },
  {
    id: 's3',
    title: '示例文章：再早一些的一篇',
    path: '/sample/zh',
    date: Date.UTC(2026, 10, 8)
  }
]

export const getStaticProps = async () => {
  try {
    const posts =
      !blogDatabaseId && process.env.VERCEL_ENV !== 'production'
        ? samplePosts
        : await getBlogPosts()

    return { props: { site, posts }, revalidate: 10 }
  } catch (err) {
    console.error('page error', domain, err)

    // we don't want to publish the error version of this page, so
    // let next.js know explicitly that incremental SSG failed
    throw err
  }
}

export default function BlogIndexPage(props) {
  return <BlogIndex {...props} />
}
