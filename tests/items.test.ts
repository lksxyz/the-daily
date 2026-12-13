import { fileURLToPath } from "node:url"

import { NetlifyDB } from "@netlify/database-dev"
import { parseIcs } from "@the-daily/shared"
import { Client } from "pg"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import type serverHandler from "../netlify/server/index"

const migrations = fileURLToPath(new URL("../netlify/database/migrations", import.meta.url))
const userId = "user-test"
const otherUserId = "user-other"

let database: NetlifyDB
let client: Client
let handler: typeof serverHandler
let repository: typeof import("../netlify/server/items")
let closePool: (() => Promise<void>) | undefined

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
  await client.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Test User', 'test@example.com', true, now(), now())`,
    [userId]
  )
  await client.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Other User', 'other@example.com', true, now(), now())`,
    [otherUserId]
  )

  // Env and schema must exist before the db client modules are evaluated.
  const { db } = await import("@the-daily/db")
  repository = await import("../netlify/server/items")
  handler = (await import("../netlify/server/index")).default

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

describe("items", () => {
  it("creates, lists, updates and deletes tasks", async () => {
    const task = await repository.createItem(userId, {
      kind: "task",
      title: "Write report",
      dueAt: "2026-12-20T09:00:00.000Z",
    })

    expect(task).toMatchObject({
      kind: "task",
      title: "Write report",
      completed: false,
    })

    const listed = await repository.listItems(userId, "task")
    expect(listed.map((item) => item.id)).toContain(task.id)

    const updated = await repository.updateItem(userId, task.id, {
      completed: true,
      title: "Write final report",
    })

    expect(updated.error).toBeUndefined()
    expect(updated.item).toMatchObject({
      completed: true,
      title: "Write final report",
    })

    expect(await repository.deleteItem(userId, task.id)).toBe(true)
    expect(await repository.getItem(userId, task.id)).toBeNull()
  })

  it("rejects events that end before they start", async () => {
    const event = await repository.createItem(userId, {
      kind: "event",
      title: "Planning",
      startAt: "2026-12-20T09:00:00.000Z",
      endAt: "2026-12-20T10:00:00.000Z",
    })

    const result = await repository.updateItem(userId, event.id, {
      endAt: "2026-12-20T08:00:00.000Z",
    })

    expect(result.error).toBe("invalid_range")
  })

  it("scopes items to their owner", async () => {
    const task = await repository.createItem(userId, {
      kind: "task",
      title: "Private task",
    })

    expect(await repository.getItem(otherUserId, task.id)).toBeNull()
    expect((await repository.updateItem(otherUserId, task.id, { title: "Hijacked" })).error).toBe(
      "not_found"
    )
    expect(await repository.deleteItem(otherUserId, task.id)).toBe(false)
  })

  it("toggles habit check-ins", async () => {
    const habit = await repository.createItem(userId, {
      kind: "habit",
      title: "Read",
    })

    expect(await repository.setCheckin(userId, habit.id, "2026-12-13", true)).toBe("ok")

    const listed = await repository.listItems(userId, "habit")
    expect(listed.find((item) => item.id === habit.id)?.checkins).toEqual(["2026-12-13"])

    await repository.setCheckin(userId, habit.id, "2026-12-13", false)
    const afterRemoval = await repository.listItems(userId, "habit")
    expect(afterRemoval.find((item) => item.id === habit.id)?.checkins).toEqual([])
  })

  it("imports events once per ICS UID", async () => {
    const { events } = parseIcs(
      [
        "BEGIN:VCALENDAR",
        "BEGIN:VEVENT",
        "UID:import-once@example.com",
        "DTSTART:20261220T090000Z",
        "SUMMARY:Imported planning",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n")
    )

    expect(await repository.importEvents(userId, events)).toEqual({
      imported: 1,
      skipped: 0,
    })
    expect(await repository.importEvents(userId, events)).toEqual({
      imported: 0,
      skipped: 1,
    })
  })

  it("returns 401 without a session", async () => {
    const response = await handler(
      new Request("http://localhost:8888/api/items?kind=task"),
      {} as never
    )

    expect(response.status).toBe(401)
  })
})
