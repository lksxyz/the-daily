import { randomUUID } from "node:crypto"

import { db, habitTicks, habitVersions, habits } from "../../../packages/db/src/index.ts"
import { and, asc, eq, inArray } from "drizzle-orm"

import { HttpError, requireString, requireWeekdays } from "../lib/http.ts"
import { addDays, dayOfWeek, isDay, todayIn } from "../lib/time.ts"

type HabitRow = typeof habits.$inferSelect
type VersionRow = typeof habitVersions.$inferSelect

export type HabitView = {
  id: string
  name: string
  weekdays: number[]
  archived: boolean
  archivedFrom: string | null
  restoresFrom: string | null
  streak: number
}

export type HabitOccurrenceView = {
  id: string
  name: string
  ticked: boolean
  missed: boolean
  streak: number
}

export type TickResult = {
  ticked: boolean
  streak: number
}

export type HabitHistoryDay = {
  date: string
  scheduled: boolean
  ticked: boolean
  missed: boolean
}

export type HabitDetailView = {
  habit: HabitView
  today: string
  days: HabitHistoryDay[]
}

type HabitState = {
  rows: HabitRow[]
  versions: Map<string, VersionRow[]>
  ticks: Map<string, Set<string>>
}

function maskFromWeekdays(weekdays: number[]): number {
  return weekdays.reduce((mask, weekday) => mask | (1 << (weekday - 1)), 0)
}

function weekdaysFromMask(mask: number): number[] {
  return [1, 2, 3, 4, 5, 6, 7].filter((weekday) => (mask & (1 << (weekday - 1))) !== 0)
}

function versionOn(versions: VersionRow[], day: string): VersionRow | undefined {
  let found: VersionRow | undefined

  for (const version of versions) {
    if (version.effectiveFrom <= day) {
      found = version
    } else {
      break
    }
  }

  return found
}

function isScheduled(weekdays: number, day: string): boolean {
  return (weekdays & (1 << (dayOfWeek(day) - 1))) !== 0
}

function computeStreak(versions: VersionRow[], ticks: Set<string>, today: string): number {
  const current = versionOn(versions, today)

  if (!current) {
    return 0
  }

  const first = versions[0]?.effectiveFrom
  const reference = current.archived ? addDays(current.effectiveFrom, -1) : today

  if (!first || reference < first) {
    return 0
  }

  let streak = 0

  for (let day = reference; day >= first; day = addDays(day, -1)) {
    const version = versionOn(versions, day)

    if (!version || version.archived) {
      break
    }

    if (!isScheduled(version.weekdays, day)) {
      continue
    }

    if (ticks.has(day)) {
      streak += 1
      continue
    }

    if (day === today) {
      continue
    }

    break
  }

  return streak
}

async function loadState(userId: string): Promise<HabitState> {
  const rows = await db
    .select()
    .from(habits)
    .where(eq(habits.userId, userId))
    .orderBy(asc(habits.createdAt), asc(habits.id))

  if (rows.length === 0) {
    return { rows, versions: new Map(), ticks: new Map() }
  }

  const ids = rows.map((row) => row.id)
  const versionRows = await db
    .select()
    .from(habitVersions)
    .where(inArray(habitVersions.habitId, ids))
    .orderBy(asc(habitVersions.habitId), asc(habitVersions.effectiveFrom))
  const tickRows = await db
    .select()
    .from(habitTicks)
    .where(inArray(habitTicks.habitId, ids))
    .orderBy(asc(habitTicks.habitId), asc(habitTicks.occurrenceDate))

  const versions = new Map<string, VersionRow[]>()
  const ticks = new Map<string, Set<string>>()

  for (const version of versionRows) {
    const list = versions.get(version.habitId)

    if (list) {
      list.push(version)
    } else {
      versions.set(version.habitId, [version])
    }
  }

  for (const tick of tickRows) {
    const set = ticks.get(tick.habitId)

    if (set) {
      set.add(tick.occurrenceDate)
    } else {
      ticks.set(tick.habitId, new Set([tick.occurrenceDate]))
    }
  }

  return { rows, versions, ticks }
}

function toHabitView(
  row: HabitRow,
  versions: VersionRow[],
  ticks: Set<string>,
  today: string
): HabitView {
  const current = versionOn(versions, today) ?? versions.at(-1)
  const archived = current?.archived ?? false
  const pending = versions.find((version) => version.effectiveFrom > today)
  const archivedFrom = archived
    ? (current?.effectiveFrom ?? null)
    : pending?.archived
      ? pending.effectiveFrom
      : null
  const restoresFrom = archived && pending && !pending.archived ? pending.effectiveFrom : null

  return {
    id: row.id,
    name: row.name,
    weekdays: current ? weekdaysFromMask(current.weekdays) : [],
    archived,
    archivedFrom,
    restoresFrom,
    streak: computeStreak(versions, ticks, today),
  }
}

export async function listHabits(userId: string, timeZone: string): Promise<HabitView[]> {
  const today = todayIn(timeZone)
  const state = await loadState(userId)

  return state.rows.map((row) =>
    toHabitView(row, state.versions.get(row.id) ?? [], state.ticks.get(row.id) ?? new Set(), today)
  )
}

export async function getHabitDetail(
  userId: string,
  timeZone: string,
  id: string,
  fromValue?: string | null,
  toValue?: string | null
): Promise<HabitDetailView> {
  const today = todayIn(timeZone)
  const to = toValue ?? today

  if (!isDay(to)) {
    throw new HttpError(400, "to must be a YYYY-MM-DD date")
  }

  if (to > today) {
    throw new HttpError(400, "Future Days are not available")
  }

  const from = fromValue ?? addDays(to, -29)

  if (!isDay(from)) {
    throw new HttpError(400, "from must be a YYYY-MM-DD date")
  }

  if (from > to) {
    throw new HttpError(400, "from must be before or on to")
  }

  const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

  if (span > 366) {
    throw new HttpError(400, "History range cannot exceed 366 days")
  }

  const row = await getHabitRow(userId, id)
  const versions = await getVersions(id)
  const ticks = await ticksFor(id)
  const days: HabitHistoryDay[] = []
  let current = from

  while (current <= to) {
    const version = versionOn(versions, current)
    const scheduled = Boolean(
      version && !version.archived && isScheduled(version.weekdays, current)
    )
    const ticked = ticks.has(current)

    days.push({
      date: current,
      scheduled,
      ticked,
      missed: scheduled && current < today && !ticked,
    })
    current = addDays(current, 1)
  }

  return {
    habit: toHabitView(row, versions, ticks, today),
    today,
    days,
  }
}

export async function listHabitOccurrences(
  userId: string,
  day: string,
  today: string
): Promise<HabitOccurrenceView[]> {
  const state = await loadState(userId)
  const occurrences: HabitOccurrenceView[] = []

  for (const row of state.rows) {
    const versions = state.versions.get(row.id) ?? []
    const version = versionOn(versions, day)

    if (!version || version.archived || !isScheduled(version.weekdays, day)) {
      continue
    }

    const ticks = state.ticks.get(row.id) ?? new Set<string>()
    const ticked = ticks.has(day)

    occurrences.push({
      id: row.id,
      name: row.name,
      ticked,
      missed: day < today && !ticked,
      streak: computeStreak(versions, ticks, today),
    })
  }

  return occurrences
}

async function getHabitRow(userId: string, id: string): Promise<HabitRow> {
  const [row] = await db
    .select()
    .from(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .limit(1)

  if (!row) {
    throw new HttpError(404, "Habit not found")
  }

  return row
}

async function getVersions(habitId: string): Promise<VersionRow[]> {
  return db
    .select()
    .from(habitVersions)
    .where(eq(habitVersions.habitId, habitId))
    .orderBy(asc(habitVersions.effectiveFrom))
}

async function upsertVersion(
  habitId: string,
  effectiveFrom: string,
  weekdays: number,
  archived: boolean
): Promise<void> {
  await db
    .insert(habitVersions)
    .values({
      id: randomUUID(),
      habitId,
      effectiveFrom,
      weekdays,
      archived,
    })
    .onConflictDoUpdate({
      target: [habitVersions.habitId, habitVersions.effectiveFrom],
      set: { weekdays, archived },
    })
}

async function getHabitView(userId: string, timeZone: string, id: string): Promise<HabitView> {
  const today = todayIn(timeZone)
  const row = await getHabitRow(userId, id)
  const versions = await getVersions(id)
  const tickRows = await db
    .select({ occurrenceDate: habitTicks.occurrenceDate })
    .from(habitTicks)
    .where(eq(habitTicks.habitId, id))
  const ticks = new Set(tickRows.map((tick) => tick.occurrenceDate))

  return toHabitView(row, versions, ticks, today)
}

export async function createHabit(
  userId: string,
  timeZone: string,
  input: Record<string, unknown>
): Promise<HabitView> {
  const name = requireString(input.name, "name", 200)
  const weekdays = requireWeekdays(input.weekdays)
  const today = todayIn(timeZone)
  const id = randomUUID()

  await db.transaction(async (tx) => {
    await tx.insert(habits).values({ id, userId, name })
    await tx.insert(habitVersions).values({
      id: randomUUID(),
      habitId: id,
      effectiveFrom: today,
      weekdays: maskFromWeekdays(weekdays),
      archived: false,
    })
  })

  return getHabitView(userId, timeZone, id)
}

export async function updateHabit(
  userId: string,
  id: string,
  timeZone: string,
  input: Record<string, unknown>
): Promise<HabitView> {
  const row = await getHabitRow(userId, id)
  const today = todayIn(timeZone)
  const tomorrow = addDays(today, 1)
  const name = input.name === undefined ? undefined : requireString(input.name, "name", 200)

  if (name !== undefined && name !== row.name) {
    await db.update(habits).set({ name, updatedAt: new Date() }).where(eq(habits.id, row.id))
  }

  if (input.weekdays !== undefined) {
    const weekdays = requireWeekdays(input.weekdays)
    const versions = await getVersions(id)
    const current = versionOn(versions, today)
    const pending = versions.find((version) => version.effectiveFrom === tomorrow)
    const archived = pending?.archived ?? current?.archived ?? false

    await upsertVersion(id, tomorrow, maskFromWeekdays(weekdays), archived)
  }

  return getHabitView(userId, timeZone, id)
}

async function setArchived(
  userId: string,
  id: string,
  timeZone: string,
  archived: boolean
): Promise<HabitView> {
  const today = todayIn(timeZone)
  const tomorrow = addDays(today, 1)
  const versions = await getVersions(id)

  if (versions.length === 0) {
    throw new HttpError(404, "Habit not found")
  }

  const current = versionOn(versions, today)
  const pending = versions.find((version) => version.effectiveFrom === tomorrow)
  const weekdays = pending?.weekdays ?? current?.weekdays ?? versions.at(-1)?.weekdays ?? 0

  await upsertVersion(id, tomorrow, weekdays, archived)

  return getHabitView(userId, timeZone, id)
}

export async function archiveHabit(
  userId: string,
  id: string,
  timeZone: string
): Promise<HabitView> {
  await getHabitRow(userId, id)

  return setArchived(userId, id, timeZone, true)
}

export async function restoreHabit(
  userId: string,
  id: string,
  timeZone: string
): Promise<HabitView> {
  await getHabitRow(userId, id)

  return setArchived(userId, id, timeZone, false)
}

export async function deleteHabit(userId: string, id: string): Promise<void> {
  const deleted = await db
    .delete(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .returning()

  if (deleted.length === 0) {
    throw new HttpError(404, "Habit not found")
  }
}

async function ticksFor(habitId: string): Promise<Set<string>> {
  const rows = await db
    .select({ occurrenceDate: habitTicks.occurrenceDate })
    .from(habitTicks)
    .where(eq(habitTicks.habitId, habitId))

  return new Set(rows.map((row) => row.occurrenceDate))
}

export async function tickHabit(
  userId: string,
  id: string,
  timeZone: string,
  day: string
): Promise<TickResult> {
  const today = todayIn(timeZone)

  if (day !== today) {
    throw new HttpError(403, "Only Today can be ticked")
  }

  const row = await getHabitRow(userId, id)
  const versions = await getVersions(row.id)
  const version = versionOn(versions, today)

  if (!version || version.archived || !isScheduled(version.weekdays, today)) {
    throw new HttpError(400, "Habit is not scheduled today")
  }

  await db
    .insert(habitTicks)
    .values({ id: randomUUID(), habitId: row.id, occurrenceDate: today })
    .onConflictDoNothing()

  const ticks = await ticksFor(row.id)

  return { ticked: true, streak: computeStreak(versions, ticks, today) }
}

export async function untickHabit(
  userId: string,
  id: string,
  timeZone: string,
  day: string
): Promise<TickResult> {
  const today = todayIn(timeZone)

  if (day !== today) {
    throw new HttpError(403, "Only Today can be changed")
  }

  const row = await getHabitRow(userId, id)

  await db
    .delete(habitTicks)
    .where(and(eq(habitTicks.habitId, row.id), eq(habitTicks.occurrenceDate, today)))

  const versions = await getVersions(row.id)
  const ticks = await ticksFor(row.id)

  return { ticked: false, streak: computeStreak(versions, ticks, today) }
}
