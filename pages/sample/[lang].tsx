import { type GetStaticPaths, type GetStaticProps } from 'next'
import { type ExtendedRecordMap } from 'notion-types'

import { NotionPage } from '@/components/NotionPage'
import { site } from '@/lib/config'
import { type PageProps } from '@/lib/types'

// PREVIEW ONLY: a made-up post for reviewing the article layout before there is
// a real one. Remove this page and the sample posts in pages/index.tsx once the
// blog database exists.

type Run = [string] | [string, Array<[string] | [string, string]>]
type Line = { type: string; runs: Run[]; children?: Line[] }

const text = (...runs: Run[]): Line => ({ type: 'text', runs })
const heading = (title: string): Line => ({
  type: 'sub_header',
  runs: [[title]]
})
const quote = (title: string, ...children: string[]): Line => ({
  type: 'quote',
  runs: [[title]],
  children: children.map((child) => text([child]))
})

const samples: Record<string, { title: string; lines: Line[] }> = {
  zh: {
    title: '示例文章：中文标题',
    lines: [
      text(['这是一篇示例，用来看排版和动效。', [['i']]]),
      text([
        '好的正文排版，读的人不会注意到它。字号、行间距和段落之间的空白都按同一个单位来定，所以从标题到正文，再到页脚，节奏是一致的。中文字撑满方格，需要比 English text 更小一点的字号和更宽松的行距。'
      ]),
      text(
        ['在一段话里，'],
        [
          '荧光笔会像真的划过去一样，从左到右画出来，',
          [['h', 'yellow_background']]
        ],
        ['连着斜体的部分也不会断开。', [['h', 'yellow_background'], ['i']]],
        ['后面的文字照常往下走，不受影响。']
      ),
      heading('小标题和引用'),
      text([
        '页面往下滚动时，每一段会轻轻浮上来，只出现一次，不会反复打扰阅读。如果系统里打开了“减少动态效果”，这些动画会自动关掉。'
      ]),
      quote(
        '引用的文字用一条细线标出来，颜色比正文浅一些。',
        'The quoted text can also be in English, and it keeps the same rhythm.'
      ),
      text(
        ['链接也用同一种强调色，'],
        ['鼠标移上去时下划线会收起来', [['a', 'https://www.fanyiyang.top']]],
        ['，和首页的标题互相呼应。']
      ),
      heading('最后一段'),
      text([
        '再放一段普通的文字，让页面有足够的长度，可以看到滚动时的效果。段落之间留出的空白，比行与行之间的空白多一点，这样眼睛很容易找到下一段从哪里开始。'
      ]),
      text([
        '最重要的一句话，可以加粗，再用粉色的荧光笔划出来。',
        [['b'], ['h', 'pink_background']]
      ])
    ]
  },
  en: {
    title: 'Sample post with an English title',
    lines: [
      text(['A sample, for looking at the type and the motion.', [['i']]]),
      text([
        'Good text settings go unnoticed by the person reading. The type size, the space between lines and the gaps between paragraphs all come from one unit, so the page keeps the same rhythm from the title down to the footer.'
      ]),
      text(
        ['Inside a paragraph, '],
        [
          'the highlighter draws itself from left to right, like a real one, ',
          [['h', 'yellow_background']]
        ],
        [
          'and it does not break where the italics start.',
          [['h', 'yellow_background'], ['i']]
        ],
        [' The words after it carry on as usual.']
      ),
      heading('Headings and quotes'),
      text([
        'As the page scrolls, each paragraph rises gently into place, once. With “reduce motion” switched on in the system settings, all of this stays still.'
      ]),
      quote(
        'Quoted words get a thin rule on the left and a slightly lighter color than the text around them.'
      ),
      text(
        ['Links share the same accent color, and '],
        [
          'their underline slips away on hover',
          [['a', 'https://www.fanyiyang.top']]
        ],
        [', which answers the titles on the homepage.']
      ),
      heading('The last part'),
      text([
        'One more ordinary paragraph, so that the page is long enough to scroll. The gap between paragraphs is a little larger than the gap between lines, which makes it easy to find where the next one starts.'
      ]),
      text([
        'The most important sentence can be bold, with a pink highlight.',
        [['b'], ['h', 'pink_background']]
      ])
    ]
  }
}

const collectionId = '00000000-0000-4000-8000-000000000001'

const id = (i: number) =>
  `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`

function getSampleRecordMap(lang: string): ExtendedRecordMap {
  const pageId = `00000000-0000-4000-8000-0000000000${lang === 'zh' ? '10' : '20'}`
  const { title, lines } = samples[lang]

  const block: Record<string, unknown> = {
    [pageId]: {
      role: 'reader',
      value: {
        id: pageId,
        type: 'page',
        parent_id: collectionId,
        parent_table: 'collection',
        alive: true,
        created_time: Date.UTC(2026, 11, 22),
        last_edited_time: Date.UTC(2026, 11, 22),
        properties: {
          title: [[title]],
          date: [['‣', [['d', { type: 'date', start_date: '2026-12-22' }]]]]
        },
        content: lines.map((_, i) => id(i))
      }
    }
  }
  const blocks = lines.flatMap((line, i) => [
    { line, blockId: id(i), parentId: pageId },
    ...(line.children ?? []).map((child, j) => ({
      line: child,
      blockId: id(50 + i * 5 + j),
      parentId: id(i)
    }))
  ])
  for (const { line, blockId, parentId } of blocks) {
    block[blockId] = {
      role: 'reader',
      value: {
        id: blockId,
        type: line.type,
        parent_id: parentId,
        parent_table: 'block',
        alive: true,
        properties: { title: line.runs },
        content: blocks
          .filter((other) => other.parentId === blockId)
          .map((other) => other.blockId)
      }
    }
  }

  return {
    block,
    collection: {
      [collectionId]: {
        role: 'reader',
        value: {
          id: collectionId,
          name: [['Blog']],
          schema: {
            title: { name: 'Name', type: 'title' },
            date: { name: 'Published', type: 'date' }
          }
        }
      }
    },
    collection_view: {},
    collection_query: {},
    notion_user: {},
    signed_urls: {}
  } as unknown as ExtendedRecordMap
}

export const getStaticPaths: GetStaticPaths = async () => ({
  paths:
    process.env.VERCEL_ENV === 'production'
      ? []
      : Object.keys(samples).map((lang) => ({ params: { lang } })),
  fallback: false
})

export const getStaticProps: GetStaticProps<PageProps> = async ({ params }) => {
  const recordMap = getSampleRecordMap(params.lang as string)
  return { props: { site, recordMap, pageId: Object.keys(recordMap.block)[0] } }
}

export default function SamplePage(props: PageProps) {
  return <NotionPage {...props} />
}
