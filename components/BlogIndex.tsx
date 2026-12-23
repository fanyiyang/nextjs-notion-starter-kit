import cs from 'classnames'
import Link from 'next/link'
import * as React from 'react'
import BodyClassName from 'react-body-classname'

import type * as types from '@/lib/types'
import { formatPostDate } from '@/lib/format-post-date'
import { type HomepagePhoto } from '@/lib/get-homepage-photo'
import { splitPostTitle } from '@/lib/post-title'
import { type PostWithVersions } from '@/lib/post-versions'
import { getTextLanguage, languageNames } from '@/lib/text-language'
import { useDarkMode } from '@/lib/use-dark-mode'

import styles from './BlogIndex.module.css'
import { Footer } from './Footer'
import { PageHead } from './PageHead'
import { SiteHeader } from './SiteHeader'

export function BlogIndex({
  site,
  posts,
  photo
}: {
  site: types.Site
  posts: PostWithVersions[]
  photo: HomepagePhoto | null
}) {
  const { isDarkMode } = useDarkMode()

  return (
    <>
      <PageHead site={site} title={site.name} url={`https://${site.domain}`} />
      {isDarkMode && <BodyClassName className='dark-mode' />}

      <div className={styles.page}>
        <SiteHeader />

        <main
          className={cs('page-main', styles.main, photo && styles.withPhoto)}
        >
          <div>
            {posts.map((post) => {
              const { title, subtitle } = splitPostTitle(post.title)
              return (
                <article
                  key={post.id}
                  className={styles.post}
                  lang={getTextLanguage(post.title)}
                >
                  <div className={styles.meta}>
                    <time dateTime={post.day}>
                      {formatPostDate(post.day, 'en')}
                    </time>

                    {/* the post's translation, if it has one */}
                    {post.versions.slice(1).map((version) => (
                      <Link
                        key={version.language}
                        href={version.path}
                        hrefLang={version.language}
                        lang={version.language}
                        className={styles.language}
                      >
                        {languageNames[version.language]}
                      </Link>
                    ))}
                  </div>

                  <h1 className={styles.title}>
                    <Link href={post.path}>{title}</Link>
                  </h1>
                  {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                </article>
              )
            })}
          </div>

          {photo && (
            <img
              className={styles.photo}
              src={photo.src}
              alt={site.name}
              style={photo.ratio ? { aspectRatio: photo.ratio } : undefined}
            />
          )}
        </main>

        <Footer />
      </div>
    </>
  )
}
