import { randomUUID } from "node:crypto"
import { fileURLToPath } from "node:url"

import { NetlifyDB } from "@netlify/database-dev"
import { eq } from "drizzle-orm"
import { Client } from "pg"
import { Temporal } from "temporal-polyfill"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import type * as dbModule from "@the-daily/db"

import type serverHandler from "../netlify/server/index"
import type * as serverModule from "../netlify/server/index"
import type * as dayModule from "../netlify/server/services/day.ts"
import type * as eventModule from "../netlify/server/services/events.ts"
import type * as habitModule from "../netlify/server/services/habits.ts"
import type * as icsModule from "../netlify/server/services/ics.ts"
import type * as timeModule from "../netlify/server/lib/time.ts"
import type * as todoModule from "../netlify/server/services/todos.ts"

const migrations = fileURLToPath(new URL("../netlify/database/migrations", import.meta.url))

let database: NetlifyDB
let client: Client
let handler: typeof serverHandler
let routeRequest: typeof serverModule.routeRequest
let closePool: (() => Promise<void>) | undefined

let db: typeof dbModule.db
let userTable: typeof dbModule.user
let todoTable: typeof dbModule.todos
let habitTable: typeof dbModule.habits
let habitVersionTable: typeof dbModule.habitVersions
let habitTickTable: typeof dbModule.habitTicks
let eventTable: typeof dbModule.events

let time: typeof timeModule
let todoService: typeof todoModule
let habitService: typeof habitModule
let eventService: typeof eventModule
let icsService: typeof icsModule
let dayService: typeof dayModule

beforeAll(async () => {
  database = new NetlifyDB()
  const connectionString = await database.start()

  process.env.NETLIFY_DB_URL = connectionString
  process.env.NETLIFY_DB_DRIVER = "server"
  process.env.BETTER_AUTH_SECRET = "test-secret-test-secret-test-secret"
  process.env.BETTER_AUTH_URL = "http://localhost:8888"
  process.env.GOOGLE_CLIENT_ID = "test-client-id"
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret"

  await database.applyMigrations(migrations)

  client = new Client({ connectionString })
  await client.connect()

  // Env vars must exist before the db client and server modules are evaluated.
  const loadedDb = await import("@the-daily/db")
  db = loadedDb.db
  userTable = loadedDb.user
  todoTable = loadedDb.todos
  habitTable = loadedDb.habits
  habitVersionTable = loadedDb.habitVersions
  habitTickTable = loadedDb.habitTicks
  eventTable = loadedDb.events

  time = await import("../netlify/server/lib/time.ts")
  todoService = await import("../netlify/server/services/todos.ts")
  habitService = await import("../netlify/server/services/habits.ts")
  eventService = await import("../netlify/server/services/events.ts")
  icsService = await import("../netlify/server/services/ics.ts")
  dayService = await import("../netlify/server/services/day.ts")

  const server = await import("../netlify/server/index")
  handler = server.default
  routeRequest = server.routeRequest

  const pool = db.$client as { end?: () => Promise<void> }

  if (typeof pool.end === "function") {
    closePool = async () => {
      await pool.end?.()
    }
  }
}, 120_000)

afterAll(async () => {
  await closePool?.()
  await client?.end()
  await database?.stop()
})

async function makeUser(): Promise<string> {
  const id = randomUUID()

  await db.insert(userTable).values({
    id,
    name: "Test User",
    email: `${id}@example.com`,
  })

  return id
}

function compact(day: string): string {
  return day.replaceAll("-", "")
}

function ics(events: string[]): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//EN", ...events, "END:VCALENDAR"].join(
    "\r\n"
  )
}

describe("auth wiring", () => {
  it("creates every Better Auth table", async () => {
    const { rows } = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public'"
    )

    expect(rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(["account", "session", "user", "verification"])
    )
  })

  it("serves Better Auth under /api/auth", async () => {
    const response = await handler(
      new Request("http://localhost:8888/api/auth/get-session"),
      {} as never
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toBeNull()
  })

  it("returns 404 outside /api/auth", async () => {
    const response = await handler(new Request("http://localhost:8888/nope"), {} as never)

    expect(response.status).toBe(404)
  })

  it("requires a session for domain endpoints", async () => {
    const response = await handler(new Request("http://localhost:8888/api/day"), {} as never)

    expect(response.status).toBe(401)
  })
})

describe("HTTP routes", () => {
  it("dispatches day, todo, habit, import, and export requests", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const api = (path: string): URL => new URL(`http://localhost:8888${path}`)
    const jsonHeaders = { "content-type": "application/json" }

    const dayResponse = await routeRequest(
      new Request(api("/api/day")),
      api("/api/day"),
      userId,
      "UTC"
    )

    expect(dayResponse.status).toBe(200)
    await expect(dayResponse.json()).resolves.toMatchObject({ date: today, isToday: true })

    const todoResponse = await routeRequest(
      new Request(api("/api/todos"), {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ title: "Route todo" }),
      }),
      api("/api/todos"),
      userId,
      "UTC"
    )

    expect(todoResponse.status).toBe(201)
    const todo = (await todoResponse.json()) as { id: string }

    const patchResponse = await routeRequest(
      new Request(api(`/api/todos/${todo.id}`), {
        method: "PATCH",
        headers: jsonHeaders,
        body: JSON.stringify({ completed: true }),
      }),
      api(`/api/todos/${todo.id}`),
      userId,
      "UTC"
    )

    expect(patchResponse.status).toBe(200)
    await expect(patchResponse.json()).resolves.toMatchObject({ id: todo.id, missed: false })

    const habitResponse = await routeRequest(
      new Request(api("/api/habits"), {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ name: "Route habit", weekdays: [1, 2, 3, 4, 5, 6, 7] }),
      }),
      api("/api/habits"),
      userId,
      "UTC"
    )

    expect(habitResponse.status).toBe(201)
    const habit = (await habitResponse.json()) as { id: string }

    const tickResponse = await routeRequest(
      new Request(api(`/api/habits/${habit.id}/ticks/${today}`), { method: "PUT" }),
      api(`/api/habits/${habit.id}/ticks/${today}`),
      userId,
      "UTC"
    )

    expect(tickResponse.status).toBe(200)
    await expect(tickResponse.json()).resolves.toMatchObject({ ticked: true, streak: 1 })

    const source = ics([
      [
        "BEGIN:VEVENT",
        "UID:route-single",
        `DTSTAMP:${compact(today)}T000000Z`,
        `DTSTART:${compact(today)}T090000Z`,
        `DTEND:${compact(today)}T100000Z`,
        "SUMMARY:Route single",
        "END:VEVENT",
      ].join("\r\n"),
    ])
    const form = new FormData()
    form.append("file", new Blob([source], { type: "text/calendar" }), "route.ics")

    const importResponse = await routeRequest(
      new Request(api("/api/events/import"), { method: "POST", body: form }),
      api("/api/events/import"),
      userId,
      "UTC"
    )

    expect(importResponse.status).toBe(200)
    await expect(importResponse.json()).resolves.toMatchObject({ added: 1, failed: 0 })

    const exportResponse = await routeRequest(
      new Request(api("/api/events/export")),
      api("/api/events/export"),
      userId,
      "UTC"
    )

    expect(exportResponse.status).toBe(200)
    expect(exportResponse.headers.get("content-type")).toContain("text/calendar")
    expect(await exportResponse.text()).toContain("SUMMARY:Route single")
  })
})

describe("todos", () => {
  it("expires unfinished todos as missed and blocks past writes", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const past = time.addDays(today, -1)

    const created = await todoService.createTodo(userId, "UTC", {
      title: "Write the flow",
      note: "Draft",
    })

    expect(created.missed).toBe(false)

    const completed = await todoService.updateTodo(userId, created.id, "UTC", {
      completed: true,
    })

    expect(completed.completedAt).not.toBeNull()

    await db.insert(todoTable).values({
      id: randomUUID(),
      userId,
      day: past,
      title: "Old task",
      completedAt: null,
    })

    const pastDay = await dayService.getDay(userId, "UTC", past)

    expect(pastDay.isPast).toBe(true)
    expect(pastDay.todos[0]?.missed).toBe(true)

    await expect(
      todoService.updateTodo(userId, pastDay.todos[0]?.id ?? "", "UTC", { title: "Nope" })
    ).rejects.toMatchObject({ status: 403 })
  })
})

describe("habits", () => {
  it("ticks once per day and applies schedule changes tomorrow", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const habit = await habitService.createHabit(userId, "UTC", {
      name: "Read",
      weekdays: [1, 2, 3, 4, 5, 6, 7],
    })

    await expect(habitService.tickHabit(userId, habit.id, "UTC", today)).resolves.toEqual({
      ticked: true,
      streak: 1,
    })
    await expect(habitService.tickHabit(userId, habit.id, "UTC", today)).resolves.toEqual({
      ticked: true,
      streak: 1,
    })

    const day = await dayService.getDay(userId, "UTC", today)

    expect(day.habits).toMatchObject([{ id: habit.id, ticked: true, missed: false, streak: 1 }])

    await habitService.updateHabit(userId, habit.id, "UTC", { weekdays: [3] })

    const versions = await db
      .select()
      .from(habitVersionTable)
      .where(eq(habitVersionTable.habitId, habit.id))
      .orderBy(habitVersionTable.effectiveFrom)

    expect(versions).toHaveLength(2)
    expect(versions[0]?.effectiveFrom).toBe(today)
    expect(versions[0]?.weekdays).toBe(127)
    expect(versions[1]?.effectiveFrom).toBe(time.addDays(today, 1))
    expect(versions[1]?.weekdays).toBe(4)

    await habitService.archiveHabit(userId, habit.id, "UTC")

    const archivedVersions = await db
      .select()
      .from(habitVersionTable)
      .where(eq(habitVersionTable.habitId, habit.id))
      .orderBy(habitVersionTable.effectiveFrom)

    expect(archivedVersions[1]?.archived).toBe(true)
    expect(archivedVersions[1]?.weekdays).toBe(4)

    const view = (await habitService.listHabits(userId, "UTC")).find(
      (entry) => entry.id === habit.id
    )

    expect(view?.archived).toBe(false)
    expect(view?.archivedFrom).toBe(time.addDays(today, 1))
  })

  it("freezes history, resets the streak across an archive gap, and backfills misses", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const habitId = randomUUID()

    await db.insert(habitTable).values({ id: habitId, userId, name: "Stretch" })
    await db.insert(habitVersionTable).values([
      {
        id: randomUUID(),
        habitId,
        effectiveFrom: time.addDays(today, -4),
        weekdays: 127,
        archived: false,
      },
      {
        id: randomUUID(),
        habitId,
        effectiveFrom: time.addDays(today, -1),
        weekdays: 127,
        archived: true,
      },
      {
        id: randomUUID(),
        habitId,
        effectiveFrom: today,
        weekdays: 127,
        archived: false,
      },
    ])
    await db.insert(habitTickTable).values([
      { id: randomUUID(), habitId, occurrenceDate: time.addDays(today, -2) },
      { id: randomUUID(), habitId, occurrenceDate: today },
    ])

    const view = (await habitService.listHabits(userId, "UTC")).find(
      (entry) => entry.id === habitId
    )

    expect(view?.streak).toBe(1)

    const missedDay = await dayService.getDay(userId, "UTC", time.addDays(today, -2))

    expect(missedDay.habits).toMatchObject([{ id: habitId, ticked: true, missed: false }])

    const archivedDay = await dayService.getDay(userId, "UTC", time.addDays(today, -1))

    expect(archivedDay.habits).toHaveLength(0)

    const missedHabitId = randomUUID()

    await db.insert(habitTable).values({ id: missedHabitId, userId, name: "Meditate" })
    await db.insert(habitVersionTable).values({
      id: randomUUID(),
      habitId: missedHabitId,
      effectiveFrom: time.addDays(today, -2),
      weekdays: 127,
      archived: false,
    })

    const missedHabitDay = await dayService.getDay(userId, "UTC", time.addDays(today, -1))

    expect(missedHabitDay.habits).toMatchObject([
      { id: missedHabitId, ticked: false, missed: true },
    ])
  })

  it("hard deletes a habit and its ticks", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const habit = await habitService.createHabit(userId, "UTC", {
      name: "Walk",
      weekdays: [1, 2, 3, 4, 5, 6, 7],
    })

    await habitService.tickHabit(userId, habit.id, "UTC", today)
    await habitService.deleteHabit(userId, habit.id)

    const habitRows = await db.select().from(habitTable).where(eq(habitTable.id, habit.id))
    const tickRows = await db
      .select()
      .from(habitTickTable)
      .where(eq(habitTickTable.habitId, habit.id))

    expect(habitRows).toHaveLength(0)
    expect(tickRows).toHaveLength(0)
  })
})

describe("events", () => {
  it("creates, clips multi-day events, and soft deletes", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const tomorrow = time.addDays(today, 1)
    const start = new Date(time.dayBounds(today, "UTC").start.getTime() + 9 * 60 * 60 * 1000)

    const event = await eventService.createEvent(userId, "UTC", {
      title: "Standup",
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    })

    const tomorrowStart = new Date(
      time.dayBounds(tomorrow, "UTC").start.getTime() + 10 * 60 * 60 * 1000
    )
    const tomorrowEvent = await eventService.createEvent(userId, "UTC", {
      title: "Tomorrow",
      startsAt: tomorrowStart.toISOString(),
      endsAt: new Date(tomorrowStart.getTime() + 60 * 60 * 1000).toISOString(),
    })

    const day = await dayService.getDay(userId, "UTC", today)

    expect(day.events.map((entry) => entry.id)).toContain(event.id)
    expect(day.tomorrowEvents.map((entry) => entry.id)).toContain(tomorrowEvent.id)

    const allDay = await eventService.createEvent(userId, "UTC", {
      title: "Trip",
      isAllDay: true,
      startDate: today,
      endDate: time.addDays(today, 2),
    })

    expect(
      (await eventService.listEventsForDay(userId, today, "UTC")).map((entry) => entry.id)
    ).toContain(allDay.id)
    expect(
      (await eventService.listEventsForDay(userId, tomorrow, "UTC")).map((entry) => entry.id)
    ).toContain(allDay.id)

    await eventService.deleteEvent(userId, allDay.id, "UTC")

    expect(
      (await eventService.listEventsForDay(userId, today, "UTC")).map((entry) => entry.id)
    ).not.toContain(allDay.id)

    const [deletedRow] = await db.select().from(eventTable).where(eq(eventTable.id, allDay.id))

    expect(deletedRow?.deletedAt).not.toBeNull()

    await expect(
      eventService.createEvent(userId, "UTC", {
        title: "Future",
        isAllDay: true,
        startDate: time.addDays(today, 2),
        endDate: time.addDays(today, 3),
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it("blocks edits to events that ended before today", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const past = time.addDays(today, -1)
    const id = randomUUID()

    await db.insert(eventTable).values({
      id,
      userId,
      sourceUid: randomUUID(),
      title: "Old meeting",
      isAllDay: false,
      startsAt: new Date(time.dayBounds(past, "UTC").start.getTime() + 9 * 60 * 60 * 1000),
      endsAt: new Date(time.dayBounds(past, "UTC").start.getTime() + 10 * 60 * 60 * 1000),
    })

    await expect(
      eventService.updateEvent(userId, id, "UTC", { title: "Nope" })
    ).rejects.toMatchObject({ status: 403 })
  })
})

describe("ICS", () => {
  it("imports recurring events once and exports a flat, re-importable calendar", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const next = time.addDays(today, 1)
    const source = ics([
      [
        "BEGIN:VEVENT",
        "UID:single-1",
        `DTSTAMP:${compact(today)}T000000Z`,
        `DTSTART:${compact(today)}T090000Z`,
        `DTEND:${compact(today)}T100000Z`,
        "SUMMARY:Single",
        "END:VEVENT",
      ].join("\r\n"),
      [
        "BEGIN:VEVENT",
        "UID:all-day-1",
        `DTSTAMP:${compact(today)}T000000Z`,
        `DTSTART;VALUE=DATE:${compact(today)}`,
        `DTEND;VALUE=DATE:${compact(next)}`,
        "SUMMARY:All day",
        "END:VEVENT",
      ].join("\r\n"),
      [
        "BEGIN:VEVENT",
        "UID:series-1",
        `DTSTAMP:${compact(today)}T000000Z`,
        `DTSTART:${compact(today)}T120000Z`,
        `DTEND:${compact(today)}T130000Z`,
        "RRULE:FREQ=WEEKLY;COUNT=3",
        "SUMMARY:Weekly",
        "END:VEVENT",
      ].join("\r\n"),
      [
        "BEGIN:VEVENT",
        "UID:series-1",
        `DTSTAMP:${compact(today)}T000000Z`,
        `RECURRENCE-ID:${compact(today)}T120000Z`,
        `DTSTART:${compact(today)}T140000Z`,
        `DTEND:${compact(today)}T150000Z`,
        "SUMMARY:Weekly moved",
        "END:VEVENT",
      ].join("\r\n"),
    ])

    const first = await icsService.importEvents(userId, "UTC", source)

    expect(first.added).toBe(5)
    expect(first.failed).toBe(0)

    const second = await icsService.importEvents(userId, "UTC", source)

    expect(second.added).toBe(0)
    expect(second.skipped).toBe(5)

    const series = await db
      .select()
      .from(eventTable)
      .where(eq(eventTable.userId, userId))
      .orderBy(eventTable.startsAt)

    expect(series).toHaveLength(5)
    expect(series.filter((row) => row.sourceUid === "series-1")).toHaveLength(3)
    expect(
      series.some(
        (row) =>
          row.sourceUid === "series-1" && row.startsAt?.toISOString().endsWith("T14:00:00.000Z")
      )
    ).toBe(true)

    const exported = await icsService.exportEvents(userId)

    expect(exported).toContain("BEGIN:VCALENDAR")
    expect(exported).toContain("X-THEDAILY-EVENT-ID:")
    expect(exported).toContain("X-THEDAILY-SOURCE-UID:")
    expect(exported).toContain("SUMMARY:Weekly moved")

    const otherUserId = await makeUser()
    const restored = await icsService.importEvents(otherUserId, "UTC", exported)

    expect(restored.added).toBe(5)

    const again = await icsService.importEvents(otherUserId, "UTC", exported)

    expect(again.added).toBe(0)
  })

  it("does not resurrect a deleted event on re-import", async () => {
    const userId = await makeUser()
    const today = time.todayIn("UTC")
    const next = time.addDays(today, 1)
    const source = ics([
      [
        "BEGIN:VEVENT",
        "UID:tombstone-1",
        `DTSTAMP:${compact(today)}T000000Z`,
        `DTSTART;VALUE=DATE:${compact(today)}`,
        `DTEND;VALUE=DATE:${compact(next)}`,
        "SUMMARY:Tombstone",
        "END:VEVENT",
      ].join("\r\n"),
    ])

    expect((await icsService.importEvents(userId, "UTC", source)).added).toBe(1)

    const rows = await db.select().from(eventTable).where(eq(eventTable.userId, userId))
    const row = rows[0]

    if (!row) {
      throw new Error("Expected an imported event")
    }

    await eventService.deleteEvent(userId, row.id, "UTC")

    const again = await icsService.importEvents(userId, "UTC", source)

    expect(again.added).toBe(0)
    expect(again.skipped).toBe(1)

    const [deletedRow] = await db.select().from(eventTable).where(eq(eventTable.id, row.id))

    expect(deletedRow?.deletedAt).not.toBeNull()
  })

  it("keeps floating wall time in the viewer timezone and preserves all-day dates", async () => {
    const userId = await makeUser()
    const source = ics([
      [
        "BEGIN:VEVENT",
        "UID:float-fixed",
        "DTSTAMP:20300101T000000Z",
        "DTSTART:20300115T090000",
        "DTEND:20300115T100000",
        "SUMMARY:Floating",
        "END:VEVENT",
      ].join("\r\n"),
      [
        "BEGIN:VEVENT",
        "UID:allday-fixed",
        "DTSTAMP:20300101T000000Z",
        "DTSTART;VALUE=DATE:20300116",
        "DTEND;VALUE=DATE:20300117",
        "SUMMARY:All day fixed",
        "END:VEVENT",
      ].join("\r\n"),
    ])

    const result = await icsService.importEvents(userId, "America/New_York", source)

    expect(result.added).toBe(2)

    const rows = await db.select().from(eventTable).where(eq(eventTable.userId, userId))
    const floating = rows.find((row) => row.sourceUid === "float-fixed")
    const allDay = rows.find((row) => row.sourceUid === "allday-fixed")

    expect(floating?.startsAt).toBeInstanceOf(Date)
    expect(allDay?.startDate).toBe("2030-01-16")
    expect(allDay?.endDate).toBe("2030-01-17")

    const localHour = Temporal.Instant.from(
      floating?.startsAt?.toISOString() ?? ""
    ).toZonedDateTimeISO("America/New_York").hour

    expect(localHour).toBe(9)
  })
})
