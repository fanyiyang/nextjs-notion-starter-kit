import type { GetServerSideProps } from 'next'
import RSS from 'rss'

import * as config from '@/lib/config'
import { getBlogPosts } from '@/lib/get-blog-posts'
import { getSocialImageUrl } from '@/lib/get-social-image-url'

export const getServerSideProps: GetServerSideProps = async ({ req, res }) => {
  if (req.method !== 'GET') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json')
    res.write(JSON.stringify({ error: 'method not allowed' }))
    res.end()
    return { props: {} }
  }

  const ttlMinutes = 60
  const ttlSeconds = ttlMinutes * 60

  const feed = new RSS({
    title: config.name,
    site_url: config.host,
    feed_url: `${config.host}/feed`,
    language: config.language,
    ttl: ttlMinutes
  })

  for (const post of await getBlogPosts()) {
    const socialImageUrl = getSocialImageUrl(post.id)

    feed.item({
      title: post.title,
      url: `${config.host}${encodeURI(post.path)}`,
      date: new Date(post.time),
      description: config.description,
      enclosure: socialImageUrl
        ? { url: socialImageUrl, type: 'image/jpeg' }
        : undefined
    })
  }

  res.setHeader(
    'Cache-Control',
    `public, max-age=${ttlSeconds}, stale-while-revalidate=${ttlSeconds}`
  )
  res.setHeader('Content-Type', 'text/xml; charset=utf-8')
  res.write(feed.xml({ indent: true }))
  res.end()

  return { props: {} }
}

export default function noop() {
  return null
}
