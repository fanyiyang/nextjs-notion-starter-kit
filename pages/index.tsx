import { BlogIndex } from '@/components/BlogIndex'
import { domain, site } from '@/lib/config'
import { getBlogPosts } from '@/lib/get-blog-posts'
import { getHomepagePhoto } from '@/lib/get-homepage-photo'
import { checkTranslations } from '@/lib/post-versions'

export const getStaticProps = async () => {
  try {
    const [posts, photo] = await Promise.all([
      getBlogPosts(),
      getHomepagePhoto()
    ])

    await checkTranslations(posts)

    return { props: { site, posts, photo }, revalidate: 10 }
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
