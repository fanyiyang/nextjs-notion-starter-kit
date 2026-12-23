import { siteConfig } from './lib/site-config'

export default siteConfig({
  // the site's root Notion page (required)
  rootNotionPageId: '53fff075238b4a44bcc4ed0f4388a4ae',

  // if you want to restrict pages to a single notion workspace (optional)
  // (this should be a Notion ID; see the docs for how to extract this)
  rootNotionSpaceId: null,

  // basic site info (required)
  name: 'Yiyang Fan Blog',
  domain: 'fanyiyang.top',
  author: 'Yiyang Fan',

  // open graph metadata (optional)
  description: "Yiyang Fan's personal blog",

  // primary content language, used for <html lang> and the RSS feed (optional)
  language: 'zh',

  // time zone for the dates of posts, and for when scheduled posts go live
  timeZone: 'America/New_York',

  // social usernames (optional)
  twitter: 'yiyang',
  github: 'fanyiyang',
  linkedin: 'yiyang-fan-b67175289',
  // papers link for the footer's paper icon; while null, the icon is a placeholder
  papers: null,
  // mastodon: '#', // optional mastodon profile URL, provides link verification
  // newsletter: '#', // optional newsletter URL
  // youtube: '#', // optional youtube channel name or `channel/UCGbXXXXXXXXXXXXXXXXXXXXXX`

  // default notion icon and cover images for site-wide consistency (optional)
  // page-specific values will override these site-wide defaults
  defaultPageIcon: null,
  defaultPageCover: null,
  defaultPageCoverPosition: 0.5,

  // whether or not to enable support for LQIP preview images (optional)
  // NOTE: disabled because there's no redis cache configured; without one,
  // every page regeneration recomputes all preview images from scratch, which
  // slows down ISR and hammers Notion's API. Re-enable together with redis.
  isPreviewImageSupportEnabled: false,

  // whether or not redis is enabled for caching generated preview images (optional)
  // NOTE: if you enable redis, you need to set the `REDIS_HOST` and `REDIS_PASSWORD`
  // environment variables. see the readme for more info
  isRedisEnabled: false,

  // map of notion page IDs to URL paths (optional)
  // any pages defined here will override their default URL paths
  // example:
  //
  // pageUrlOverrides: {
  //   '/foo': '067dd719a912471ea9a3ac10710e7fdf',
  //   '/bar': '0be6efce9daf42688f65c76b89f8eb27'
  // }
  pageUrlOverrides: null,

  // the Notion database that the homepage lists posts from, newest first
  blogDatabaseId: '43fdb8a02d4c81e9ba28f0683a9ad717',

  // the Notion page with the photo that the homepage shows beside the posts
  homepagePhotoPageId: '43fdb8a02d4c81938aece7dad5d09f87',

  // links in the header of the homepage and of every Notion page
  navigationStyle: 'custom',
  navigationLinks: [
    { title: 'Blog', url: '/' },
    { title: 'Travel', url: 'https://fanyiyang.github.io/travel-map/' },
    { title: 'Photos', url: '/photos' },
    { title: 'More', url: '/more' }
  ]
})
