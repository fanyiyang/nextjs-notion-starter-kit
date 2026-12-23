import Link from 'next/link'
import * as React from 'react'
import BodyClassName from 'react-body-classname'

import type * as types from '@/lib/types'
import { formatPostDate } from '@/lib/format-post-date'
import { type BlogPost } from '@/lib/get-blog-posts'
import { getTextLanguage } from '@/lib/text-language'
import { useDarkMode } from '@/lib/use-dark-mode'

import styles from './BlogIndex.module.css'
import { Footer } from './Footer'
import { PageHead } from './PageHead'
import { SiteHeader } from './SiteHeader'

export function BlogIndex({
  site,
  posts
}: {
  site: types.Site
  posts: BlogPost[]
}) {
  const { isDarkMode } = useDarkMode()

  return (
    <>
      <PageHead site={site} title={site.name} url={`https://${site.domain}`} />
      {isDarkMode && <BodyClassName className='dark-mode' />}

      <div className={styles.page}>
        <SiteHeader />

        <main className={`page-main ${styles.posts}`}>
          {posts.map((post) => (
            <article
              key={post.id}
              className={styles.post}
              lang={getTextLanguage(post.title)}
            >
              <time
                className={styles.date}
                dateTime={new Date(post.date).toISOString().slice(0, 10)}
              >
                {formatPostDate(post.date, 'en')}
              </time>
              <h1 className={styles.title}>
                <Link href={post.path}>{post.title}</Link>
              </h1>
            </article>
          ))}
        </main>

        <Footer />
      </div>
    </>
  )
}
