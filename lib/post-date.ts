import {
  type ExtendedRecordMap,
  type FormattedDate,
  type PageBlock
} from 'notion-types'
import { getBlockValue } from 'notion-utils'

import { timeZone } from './config'

export interface PostDate {
  /** when the post goes live, in milliseconds since the epoch */
  time: number
  /** the date to print, as YYYY-MM-DD */
  day: string
}

/**
 * A post's date: its "Published" property, or when its Notion page was created
 * if that is empty. A date without a time counts from midnight, site time.
 */
export function getPostDate(
  block: PageBlock,
  recordMap: ExtendedRecordMap
): PostDate {
  const published = getPublishedProperty(block, recordMap)

  if (!published) {
    return { time: block.created_time, day: getDay(block.created_time) }
  }

  const { start_date: day, start_time: clock = '00:00' } = published
  return {
    time: getTimeInZone(`${day}T${clock}`, published.time_zone || timeZone),
    day
  }
}

/** Whether a post's time has come; until then it is scheduled. */
export function isPostLive(
  block: PageBlock,
  recordMap: ExtendedRecordMap,
  now = Date.now()
): boolean {
  return getPostDate(block, recordMap).time <= now
}

function getPublishedProperty(
  block: PageBlock,
  recordMap: ExtendedRecordMap
): FormattedDate | undefined {
  const schema = getBlockValue(recordMap.collection?.[block.parent_id])?.schema
  const propertyId = Object.keys(schema ?? {}).find(
    (id) =>
      schema[id].type === 'date' &&
      schema[id].name.toLowerCase() === 'published'
  )

  // dates are stored as [['‣', [['d', { start_date, start_time, ... }]]]]
  const properties = block.properties as Record<string, any> | undefined
  return properties?.[propertyId]?.[0]?.[1]?.[0]?.[1]
}

function getDay(time: number): string {
  // the Canadian format is YYYY-MM-DD
  return new Date(time).toLocaleDateString('en-CA', { timeZone })
}

/** Turns a wall-clock time like 2026-12-22T09:30 in a time zone into a time. */
function getTimeInZone(wallClock: string, zone: string): number {
  const asUtc = Date.parse(`${wallClock}Z`)
  const offsetAt = (time: number) =>
    Date.parse(
      `${new Date(time).toLocaleString('sv-SE', { timeZone: zone }).replace(' ', 'T')}Z`
    ) - time

  // the second look settles times next to a daylight saving change
  return asUtc - offsetAt(asUtc - offsetAt(asUtc))
}
