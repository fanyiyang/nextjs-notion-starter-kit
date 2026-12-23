import cs from 'classnames'
import Link from 'next/link'
import * as React from 'react'
import BodyClassName from 'react-body-classname'

import type * as types from '@/lib/types'
import * as config from '@/lib/config'
import { type BlogPost } from '@/lib/get-blog-posts'
import { useDarkMode } from '@/lib/use-dark-mode'

import styles from './BlogIndex.module.css'
import { Footer } from './Footer'
import { PageHead } from './PageHead'

function formatPostDate(date: number) {
  // Notion dates have no time zone, so format them in UTC to keep the same day
  return new Date(date).toLocaleDateString('en-US', {
    year: '2-digit',
    month: 'numeric',
    day: 'numeric',
    timeZone: 'UTC'
  })
}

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
        <header className={styles.header}>
          <Link href='/' className={styles.name}>
            {config.author}
          </Link>

          <nav className={styles.nav}>
            {config.navigationLinks?.map(
              (link) =>
                link?.url && (
                  <Link
                    key={link.url}
                    href={link.url}
                    className={cs(
                      styles.navLink,
                      link.url === '/' && styles.active
                    )}
                  >
                    {link.title}
                  </Link>
                )
            )}
          </nav>
        </header>

        <main className={styles.posts}>
          {posts.map((post) => (
            <article key={post.id} className={styles.post}>
              <time
                className={styles.date}
                dateTime={new Date(post.date).toISOString().slice(0, 10)}
              >
                {formatPostDate(post.date)}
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
