import cs from 'classnames'
import Link from 'next/link'
import { useRouter } from 'next/router'
import * as React from 'react'

import * as config from '@/lib/config'

import styles from './SiteHeader.module.css'

/** The header that every page shares: the name, and links to the sections. */
export function SiteHeader() {
  const path = useRouter().asPath.split(/[#?]/)[0]
  const links = config.navigationLinks?.filter((link) => link?.url) ?? []

  // posts live under Blog, the section at "/"
  const current = links.find((link) => link.url === path)?.url ?? '/'

  return (
    <header className={styles.header}>
      <Link href='/' className={styles.name}>
        {config.author}
      </Link>

      <nav className={styles.nav}>
        {links.map((link) => (
          <Link
            key={link.url}
            href={link.url}
            className={cs(styles.link, link.url === current && styles.current)}
            aria-current={link.url === path ? 'page' : undefined}
          >
            {link.title}
          </Link>
        ))}
      </nav>
    </header>
  )
}
