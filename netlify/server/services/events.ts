import { randomUUID } from "node:crypto"

import { db, events } from "../../../packages/db/src/index.ts"
import { and, asc, desc, eq, gt, isNull, lt, lte, or } from "drizzle-orm"

import { HttpError, optionalString, requireString } from "../lib/http.ts"
import { addDays, dayBounds, isDay, localDay, startOfDay, todayIn } from "../lib/time.ts"

type EventRow = typeof events.$inferSelect

export type EventView = {
  id: string
  title: string
  isAllDay: boolean
  startsAt: string | null
  endsAt: string | null
  startDate: string | null
  endDate: string | null
  location: string | null
  notes: string | null
}

function toView(row: EventRow): EventView {
  return {
    id: row.id,
    title: row.title,
    isAllDay: row.isAllDay,
    startsAt: row.startsAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    startDate: row.startDate,
    endDate: row.endDate,
    location: row.location,
    notes: row.notes,
  }
}

function parseTimestamp(value: unknown, field: string): Date {
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} is required`)
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `${field} must be an ISO timestamp`)
  }

  return date
}

function parseDay(value: unknown, field: string): string {
  if (typeof value !== "string" || !isDay(value)) {
    throw new HttpError(400, `${field} must be a YYYY-MM-DD date`)
  }

  return value
}

function requireStartDay(day: string, today: string, field: string): void {
  if (day !== today && day !== addDays(today, 1)) {
    throw new HttpError(400, `${field} must be Today or Tomorrow`)
  }
}

function hasEnded(row: EventRow, today: string, timeZone: string): boolean {
  if (row.isAllDay) {
    return (row.endDate ?? row.startDate ?? "") <= today
  }

  return (row.endsAt?.getTime() ?? 0) <= startOfDay(today, timeZone).getTime()
}

export async function listEventsForDay(
  userId: string,
  day: string,
  timeZone: string
): Promise<EventView[]> {
  const bounds = dayBounds(day, timeZone)
  const rows = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.userId, userId),
        isNull(events.deletedAt),
        or(
          and(
            eq(events.isAllDay, false),
            lt(events.startsAt, bounds.end),
            gt(events.endsAt, bounds.start)
          ),
          and(eq(events.isAllDay, true), lte(events.startDate, day), gt(events.endDate, day))
        )
      )
    )
    .orderBy(desc(events.isAllDay), asc(events.startsAt), asc(events.startDate))

  return rows.map(toView)
}

export async function listEventsInRange(
  userId: string,
  timeZone: string,
  fromValue?: string | null,
  toValue?: string | null
): Promise<EventView[]> {
  const today = todayIn(timeZone)
  const from = fromValue ?? addDays(today, -30)
  const to = toValue ?? addDays(today, 30)

  if (!isDay(from)) {
    throw new HttpError(400, "from must be a YYYY-MM-DD date")
  }

  if (!isDay(to)) {
    throw new HttpError(400, "to must be a YYYY-MM-DD date")
  }

  if (from > to) {
    throw new HttpError(400, "from must be before or on to")
  }

  const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

  if (span > 366) {
    throw new HttpError(400, "Event range cannot exceed 366 days")
  }

  const fromBound = dayBounds(from, timeZone).start
  const toBound = dayBounds(addDays(to, 1), timeZone).start
  const rows = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.userId, userId),
        isNull(events.deletedAt),
        or(
          and(
            eq(events.isAllDay, false),
            lt(events.startsAt, toBound),
            gt(events.endsAt, fromBound)
          ),
          and(eq(events.isAllDay, true), lte(events.startDate, to), gt(events.endDate, from))
        )
      )
    )
    .orderBy(asc(events.startsAt), asc(events.startDate))

  return rows.map(toView)
}

async function getEventRow(userId: string, id: string): Promise<EventRow> {
  const [row] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, id), eq(events.userId, userId), isNull(events.deletedAt)))
    .limit(1)

  if (!row) {
    throw new HttpError(404, "Event not found")
  }

  return row
}

export async function createEvent(
  userId: string,
  timeZone: string,
  input: Record<string, unknown>
): Promise<EventView> {
  const title = requireString(input.title, "title")
  const today = todayIn(timeZone)

  if (input.isAllDay !== undefined && typeof input.isAllDay !== "boolean") {
    throw new HttpError(400, "isAllDay must be a boolean")
  }

  const isAllDay = input.isAllDay === true
  const location = optionalString(input.location, "location", 2000) ?? null
  const notes = optionalString(input.notes, "notes", 10000) ?? null

  let values: typeof events.$inferInsert

  if (isAllDay) {
    const startDate = parseDay(input.startDate, "startDate")
    const endDate =
      input.endDate === undefined ? addDays(startDate, 1) : parseDay(input.endDate, "endDate")

    if (endDate <= startDate) {
      throw new HttpError(400, "endDate must be after startDate")
    }

    requireStartDay(startDate, today, "startDate")

    values = {
      id: randomUUID(),
      userId,
      sourceUid: randomUUID(),
      sourceRecurrenceId: null,
      title,
      isAllDay: true,
      startDate,
      endDate,
      location,
      notes,
    }
  } else {
    const startsAt = parseTimestamp(input.startsAt, "startsAt")
    const endsAt =
      input.endsAt === undefined
        ? new Date(startsAt.getTime() + 60 * 60 * 1000)
        : parseTimestamp(input.endsAt, "endsAt")

    if (endsAt <= startsAt) {
      throw new HttpError(400, "endsAt must be after startsAt")
    }

    requireStartDay(localDay(startsAt, timeZone), today, "startsAt")

    values = {
      id: randomUUID(),
      userId,
      sourceUid: randomUUID(),
      sourceRecurrenceId: null,
      title,
      isAllDay: false,
      startsAt,
      endsAt,
      location,
      notes,
    }
  }

  const [row] = await db.insert(events).values(values).returning()

  if (!row) {
    throw new HttpError(500, "Event could not be created")
  }

  return toView(row)
}

export async function updateEvent(
  userId: string,
  id: string,
  timeZone: string,
  input: Record<string, unknown>
): Promise<EventView> {
  const row = await getEventRow(userId, id)
  const today = todayIn(timeZone)

  if (hasEnded(row, today, timeZone)) {
    throw new HttpError(403, "Past Days are read-only")
  }

  const patch: Partial<typeof events.$inferInsert> = { updatedAt: new Date() }

  if (input.title !== undefined) {
    patch.title = requireString(input.title, "title")
  }

  if (input.location !== undefined) {
    patch.location = optionalString(input.location, "location", 2000) ?? null
  }

  if (input.notes !== undefined) {
    patch.notes = optionalString(input.notes, "notes", 10000) ?? null
  }

  if (input.isAllDay !== undefined && typeof input.isAllDay !== "boolean") {
    throw new HttpError(400, "isAllDay must be a boolean")
  }

  const touchesTime = ["isAllDay", "startsAt", "endsAt", "startDate", "endDate"].some(
    (field) => input[field] !== undefined
  )

  if (touchesTime) {
    const isAllDay = input.isAllDay === undefined ? row.isAllDay : input.isAllDay === true

    if (isAllDay) {
      let startDate: string

      if (input.startDate !== undefined) {
        startDate = parseDay(input.startDate, "startDate")
        requireStartDay(startDate, today, "startDate")
      } else if (row.isAllDay && row.startDate) {
        startDate = row.startDate
      } else {
        throw new HttpError(400, "startDate is required when switching to an all-day Event")
      }

      const endDate =
        input.endDate !== undefined
          ? parseDay(input.endDate, "endDate")
          : row.isAllDay && row.endDate
            ? row.endDate
            : addDays(startDate, 1)

      if (endDate <= startDate) {
        throw new HttpError(400, "endDate must be after startDate")
      }

      patch.isAllDay = true
      patch.startDate = startDate
      patch.endDate = endDate
      patch.startsAt = null
      patch.endsAt = null
    } else {
      let startsAt: Date

      if (input.startsAt !== undefined) {
        startsAt = parseTimestamp(input.startsAt, "startsAt")
        requireStartDay(localDay(startsAt, timeZone), today, "startsAt")
      } else if (!row.isAllDay && row.startsAt) {
        startsAt = row.startsAt
      } else {
        throw new HttpError(400, "startsAt is required when switching to a timed Event")
      }

      const endsAt =
        input.endsAt !== undefined
          ? parseTimestamp(input.endsAt, "endsAt")
          : row.isAllDay || !row.endsAt
            ? new Date(startsAt.getTime() + 60 * 60 * 1000)
            : row.endsAt

      if (endsAt <= startsAt) {
        throw new HttpError(400, "endsAt must be after startsAt")
      }

      patch.isAllDay = false
      patch.startsAt = startsAt
      patch.endsAt = endsAt
      patch.startDate = null
      patch.endDate = null
    }
  }

  const [updated] = await db.update(events).set(patch).where(eq(events.id, row.id)).returning()

  if (!updated) {
    throw new HttpError(500, "Event could not be updated")
  }

  return toView(updated)
}

export async function deleteEvent(userId: string, id: string, timeZone: string): Promise<void> {
  const row = await getEventRow(userId, id)
  const today = todayIn(timeZone)

  if (hasEnded(row, today, timeZone)) {
    throw new HttpError(403, "Past Days are read-only")
  }

  await db
    .update(events)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(events.id, row.id))
}
