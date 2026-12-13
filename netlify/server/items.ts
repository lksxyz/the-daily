import type {
  CalendarEventInput,
  CreateItemInput,
  ItemKind,
  UpdateItemInput,
} from "@the-daily/shared"
import { and, asc, desc, eq, inArray } from "drizzle-orm"

import { db, habitCheckins, items } from "../../packages/db/src/index.ts"

export type ItemRecord = typeof items.$inferSelect
export type ItemWithCheckins = ItemRecord & { checkins?: string[] }

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) {
    return undefined
  }

  return value === null ? null : new Date(value)
}

export async function listItems(userId: string, kind: ItemKind): Promise<ItemWithCheckins[]> {
  const rows = await db
    .select()
    .from(items)
    .where(and(eq(items.userId, userId), eq(items.kind, kind)))
    .orderBy(kind === "event" ? asc(items.startAt) : desc(items.createdAt))

  if (kind !== "habit" || rows.length === 0) {
    return rows
  }

  const checkins = await db
    .select({ itemId: habitCheckins.itemId, day: habitCheckins.day })
    .from(habitCheckins)
    .where(
      inArray(
        habitCheckins.itemId,
        rows.map((row) => row.id)
      )
    )
    .orderBy(asc(habitCheckins.day))
  const byItem = new Map<string, string[]>()

  for (const checkin of checkins) {
    const days = byItem.get(checkin.itemId) ?? []
    days.push(checkin.day)
    byItem.set(checkin.itemId, days)
  }

  return rows.map((row) => ({ ...row, checkins: byItem.get(row.id) ?? [] }))
}

export async function createItem(userId: string, input: CreateItemInput): Promise<ItemRecord> {
  const [row] = await db
    .insert(items)
    .values({
      id: crypto.randomUUID(),
      userId,
      kind: input.kind,
      title: input.title,
      notes: input.notes ?? null,
      dueAt: toDate(input.dueAt) ?? null,
      startAt: toDate(input.startAt) ?? null,
      endAt: toDate(input.endAt) ?? null,
      location: input.location ?? null,
      allDay: input.allDay ?? false,
    })
    .returning()

  if (!row) {
    throw new Error("Insert did not return a row")
  }

  return row
}

export async function getItem(userId: string, id: string): Promise<ItemRecord | null> {
  const [row] = await db
    .select()
    .from(items)
    .where(and(eq(items.id, id), eq(items.userId, userId)))
    .limit(1)

  return row ?? null
}

export type UpdateResult =
  | { item: ItemRecord; error?: undefined }
  | { error: "not_found" | "invalid_range"; item?: undefined }

export async function updateItem(
  userId: string,
  id: string,
  input: UpdateItemInput
): Promise<UpdateResult> {
  const existing = await getItem(userId, id)

  if (!existing) {
    return { error: "not_found" }
  }

  const startAt = input.startAt === undefined ? existing.startAt : toDate(input.startAt)
  const endAt = input.endAt === undefined ? existing.endAt : toDate(input.endAt)

  if (startAt && endAt && endAt.getTime() < startAt.getTime()) {
    return { error: "invalid_range" }
  }

  const values: Partial<typeof items.$inferInsert> = {
    startAt,
    endAt,
  }

  if (input.title !== undefined) {
    values.title = input.title
  }
  if (input.notes !== undefined) {
    values.notes = input.notes
  }
  if (input.completed !== undefined) {
    values.completed = input.completed
  }
  if (input.dueAt !== undefined) {
    values.dueAt = toDate(input.dueAt)
  }
  if (input.location !== undefined) {
    values.location = input.location
  }
  if (input.allDay !== undefined) {
    values.allDay = input.allDay
  }

  const [row] = await db
    .update(items)
    .set(values)
    .where(and(eq(items.id, id), eq(items.userId, userId)))
    .returning()

  if (!row) {
    return { error: "not_found" }
  }

  return { item: row }
}

export async function deleteItem(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(items)
    .where(and(eq(items.id, id), eq(items.userId, userId)))
    .returning()

  return rows.length > 0
}

export async function listEvents(userId: string): Promise<ItemRecord[]> {
  return db
    .select()
    .from(items)
    .where(and(eq(items.userId, userId), eq(items.kind, "event")))
    .orderBy(asc(items.startAt))
}

export type CheckinResult = "ok" | "not_found" | "not_habit"

export async function setCheckin(
  userId: string,
  itemId: string,
  day: string,
  checked: boolean
): Promise<CheckinResult> {
  const item = await getItem(userId, itemId)

  if (!item) {
    return "not_found"
  }

  if (item.kind !== "habit") {
    return "not_habit"
  }

  if (checked) {
    await db
      .insert(habitCheckins)
      .values({ id: crypto.randomUUID(), itemId, day })
      .onConflictDoNothing()
  } else {
    await db
      .delete(habitCheckins)
      .where(and(eq(habitCheckins.itemId, itemId), eq(habitCheckins.day, day)))
  }

  return "ok"
}

export function toCalendarEvent(item: ItemRecord): CalendarEventInput {
  return {
    uid: item.icsUid ?? `item-${item.id}@the-daily`,
    title: item.title,
    notes: item.notes,
    location: item.location,
    startAt: (item.startAt ?? new Date()).toISOString(),
    endAt: item.endAt?.toISOString() ?? null,
    allDay: item.allDay,
  }
}

export async function importEvents(
  userId: string,
  events: CalendarEventInput[]
): Promise<{ imported: number; skipped: number }> {
  const uids = events.map((event) => event.uid).filter((uid): uid is string => Boolean(uid))
  const existing =
    uids.length === 0
      ? []
      : await db
          .select({ uid: items.icsUid })
          .from(items)
          .where(
            and(eq(items.userId, userId), eq(items.kind, "event"), inArray(items.icsUid, uids))
          )
  const existingUids = new Set(existing.map((row) => row.uid))
  const values: (typeof items.$inferInsert)[] = []
  let skipped = 0

  for (const event of events) {
    if (event.uid && existingUids.has(event.uid)) {
      skipped += 1
      continue
    }

    values.push({
      id: crypto.randomUUID(),
      userId,
      kind: "event",
      title: event.title,
      notes: event.notes,
      location: event.location,
      startAt: new Date(event.startAt),
      endAt: event.endAt ? new Date(event.endAt) : null,
      allDay: event.allDay,
      icsUid: event.uid,
    })
  }

  if (values.length > 0) {
    await db.insert(items).values(values)
  }

  return { imported: values.length, skipped }
}
