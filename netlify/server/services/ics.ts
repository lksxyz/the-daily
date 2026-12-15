import { randomUUID } from "node:crypto"

import { db, events } from "../../../packages/db/src/index.ts"
import { and, asc, eq, isNull } from "drizzle-orm"
import ical, {
  type CalendarResponse,
  type DateWithTimeZone,
  type EventInstance,
  type VEvent,
} from "node-ical"

import { HttpError } from "../lib/http.ts"
import {
  addDays,
  addMonths,
  dayBounds,
  floatingToInstant,
  localDatePart,
  localDateTimeKey,
  todayIn,
} from "../lib/time.ts"

type Candidate = typeof events.$inferInsert

export type ImportResult = {
  added: number
  skipped: number
  failed: number
}

function textValue(value: unknown): string | null {
  if (typeof value === "string") {
    return value
  }

  if (value && typeof value === "object" && "value" in value) {
    return typeof value.value === "string" ? value.value : null
  }

  return null
}

function xValue(event: VEvent, key: string): string | null {
  return textValue(event[key])
}

function isAllDay(event: VEvent): boolean {
  return event.datetype === "date"
}

function isFloating(event: VEvent): boolean {
  return !isAllDay(event) && !event.start.tz
}

function recurrenceKey(date: DateWithTimeZone, allDay: boolean): string {
  if (allDay) {
    return localDatePart(date)
  }

  return date.tz ? date.toISOString() : localDateTimeKey(date)
}

function instantOf(date: Date, floating: boolean, timeZone: string): Date {
  return floating ? floatingToInstant(date, timeZone) : date
}

function titleOf(source: VEvent, fallback: VEvent): string {
  return textValue(source.summary) ?? textValue(fallback.summary) ?? "Untitled event"
}

function identityKey(uid: string, recurrenceId: string | null): string {
  return `${uid}\u0000${recurrenceId ?? ""}`
}

function isVEvent(component: unknown): component is VEvent {
  return (
    component !== null &&
    typeof component === "object" &&
    "type" in component &&
    component.type === "VEVENT"
  )
}

function allDayShape(start: Date, end: Date | undefined): { startDate: string; endDate: string } {
  const startDate = localDatePart(start)
  let endDate = end ? localDatePart(end) : addDays(startDate, 1)

  if (endDate <= startDate) {
    endDate = addDays(startDate, 1)
  }

  return { startDate, endDate }
}

function timedShape(
  start: Date,
  end: Date | undefined,
  floating: boolean,
  timeZone: string
): { startsAt: Date; endsAt: Date } {
  const startsAt = instantOf(start, floating, timeZone)
  const endsAt = end ? instantOf(end, floating, timeZone) : startsAt

  return { startsAt, endsAt: endsAt < startsAt ? startsAt : endsAt }
}

function baseValues(
  userId: string,
  sourceUid: string,
  sourceRecurrenceId: string | null,
  source: VEvent,
  fallback: VEvent
): Candidate {
  return {
    id: randomUUID(),
    userId,
    sourceUid,
    sourceRecurrenceId,
    title: titleOf(source, fallback),
    location: textValue(source.location) ?? textValue(fallback.location),
    notes: textValue(source.description) ?? textValue(fallback.description),
  }
}

export async function importEvents(
  userId: string,
  timeZone: string,
  icsText: string
): Promise<ImportResult> {
  const today = todayIn(timeZone)
  const fromDate = addMonths(today, -12)
  const toDate = addMonths(today, 12)
  const windowStart = dayBounds(fromDate, timeZone).start
  const windowEnd = dayBounds(addDays(toDate, 1), timeZone).start
  const paddedStart = new Date(windowStart.getTime() - 2 * 24 * 60 * 60 * 1000)
  const paddedEnd = new Date(windowEnd.getTime() + 2 * 24 * 60 * 60 * 1000)

  let parsed: CalendarResponse

  try {
    parsed = await ical.async.parseICS(icsText)
  } catch {
    throw new HttpError(400, "Invalid .ics file")
  }

  const components = Object.values(parsed).filter(isVEvent)
  const existing = await db
    .select({
      id: events.id,
      uid: events.sourceUid,
      recurrenceId: events.sourceRecurrenceId,
    })
    .from(events)
    .where(eq(events.userId, userId))
  const existingIds = new Set(existing.map((row) => row.id))
  const existingIdentities = new Set(existing.map((row) => identityKey(row.uid, row.recurrenceId)))
  const candidates: Candidate[] = []
  const candidateIdentities = new Set<string>()
  let skipped = 0
  let failed = 0

  function add(candidate: Candidate, appId: string | null): void {
    if (appId && existingIds.has(appId)) {
      skipped += 1
      return
    }

    const identity = identityKey(candidate.sourceUid, candidate.sourceRecurrenceId ?? null)

    if (existingIdentities.has(identity) || candidateIdentities.has(identity)) {
      skipped += 1
      return
    }

    candidateIdentities.add(identity)
    candidates.push(candidate)
  }

  for (const event of components) {
    if (!event.uid) {
      skipped += 1
      continue
    }

    if (event.status === "CANCELLED") {
      skipped += 1
      continue
    }

    if (!event.start) {
      failed += 1
      continue
    }

    if (event.rrule) {
      let instances: EventInstance[]

      try {
        instances = ical.expandRecurringEvent(event, {
          from: paddedStart,
          to: paddedEnd,
          includeOverrides: true,
          excludeExdates: true,
          expandOngoing: true,
          maxIterations: 20_000,
        })
      } catch {
        skipped += 1
        continue
      }

      for (const instance of instances) {
        const source = instance.event

        if (source.status === "CANCELLED") {
          skipped += 1
          continue
        }

        const allDay = instance.isFullDay
        const floating = !allDay && !instance.start.tz
        const originalRecurrenceId = source.recurrenceid
        const recurrenceId = originalRecurrenceId
          ? (xValue(source, "THEDAILY-SOURCE-RECURRENCE-ID") ??
            recurrenceKey(originalRecurrenceId, allDay))
          : (xValue(source, "THEDAILY-SOURCE-RECURRENCE-ID") ??
            recurrenceKey(instance.start, allDay))
        const sourceUid =
          xValue(source, "THEDAILY-SOURCE-UID") ?? xValue(event, "THEDAILY-SOURCE-UID") ?? event.uid
        const candidate = baseValues(userId, sourceUid, recurrenceId, source, event)

        if (allDay) {
          const shape = allDayShape(instance.start, instance.end)

          if (shape.endDate <= fromDate || shape.startDate > toDate) {
            skipped += 1
            continue
          }

          candidate.isAllDay = true
          candidate.startDate = shape.startDate
          candidate.endDate = shape.endDate
        } else {
          const shape = timedShape(instance.start, instance.end, floating, timeZone)

          if (shape.startsAt >= windowEnd || shape.endsAt <= windowStart) {
            skipped += 1
            continue
          }

          candidate.isAllDay = false
          candidate.startsAt = shape.startsAt
          candidate.endsAt = shape.endsAt
        }

        add(candidate, xValue(source, "THEDAILY-EVENT-ID"))
      }

      continue
    }

    const allDay = isAllDay(event)
    const floating = isFloating(event)
    const sourceUid = xValue(event, "THEDAILY-SOURCE-UID") ?? event.uid
    const recurrenceId =
      xValue(event, "THEDAILY-SOURCE-RECURRENCE-ID") ??
      (event.recurrenceid ? recurrenceKey(event.recurrenceid, allDay) : null)
    const candidate = baseValues(userId, sourceUid, recurrenceId, event, event)

    if (allDay) {
      const shape = allDayShape(event.start, event.end)

      candidate.isAllDay = true
      candidate.startDate = shape.startDate
      candidate.endDate = shape.endDate
    } else {
      const shape = timedShape(event.start, event.end, floating, timeZone)

      candidate.isAllDay = false
      candidate.startsAt = shape.startsAt
      candidate.endsAt = shape.endsAt
    }

    add(candidate, xValue(event, "THEDAILY-EVENT-ID"))
  }

  let added = 0

  for (let index = 0; index < candidates.length; index += 200) {
    const chunk = candidates.slice(index, index + 200)
    const inserted = await db.insert(events).values(chunk).onConflictDoNothing().returning()

    added += inserted.length
  }

  skipped += candidates.length - added

  return { added, skipped, failed }
}

const encoder = new TextEncoder()

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
}

function formatTimestamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
}

function formatDate(day: string): string {
  return day.replaceAll("-", "")
}

function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) {
    return line
  }

  let output = ""
  let current = ""
  let bytes = 0

  for (const character of line) {
    const size = encoder.encode(character).length

    if (bytes + size > 73 && current) {
      output += `${current}\r\n `
      current = ""
      bytes = 0
    }

    current += character
    bytes += size
  }

  return output + current
}

export async function exportEvents(userId: string): Promise<string> {
  const rows = await db
    .select()
    .from(events)
    .where(and(eq(events.userId, userId), isNull(events.deletedAt)))
    .orderBy(asc(events.startsAt), asc(events.startDate))
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Daily Mi//EN",
    "CALSCALE:GREGORIAN",
  ]
  const now = formatTimestamp(new Date())

  for (const row of rows) {
    if (row.isAllDay) {
      if (!row.startDate || !row.endDate) {
        continue
      }
    } else if (!row.startsAt) {
      continue
    }

    lines.push("BEGIN:VEVENT")
    lines.push(`UID:${row.id}`)
    lines.push(`DTSTAMP:${now}`)

    if (row.isAllDay && row.startDate && row.endDate) {
      lines.push(`DTSTART;VALUE=DATE:${formatDate(row.startDate)}`)
      lines.push(`DTEND;VALUE=DATE:${formatDate(row.endDate)}`)
    } else if (row.startsAt) {
      lines.push(`DTSTART:${formatTimestamp(row.startsAt)}`)
      lines.push(`DTEND:${formatTimestamp(row.endsAt ?? row.startsAt)}`)
    }

    lines.push(`SUMMARY:${escapeText(row.title)}`)

    if (row.location) {
      lines.push(`LOCATION:${escapeText(row.location)}`)
    }

    if (row.notes) {
      lines.push(`DESCRIPTION:${escapeText(row.notes)}`)
    }

    lines.push(`X-THEDAILY-EVENT-ID:${escapeText(row.id)}`)
    lines.push(`X-THEDAILY-SOURCE-UID:${escapeText(row.sourceUid)}`)

    if (row.sourceRecurrenceId) {
      lines.push(`X-THEDAILY-SOURCE-RECURRENCE-ID:${escapeText(row.sourceRecurrenceId)}`)
    }

    lines.push("END:VEVENT")
  }

  lines.push("END:VCALENDAR")

  return `${lines.map(foldLine).join("\r\n")}\r\n`
}
