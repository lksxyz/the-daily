import { fileURLToPath } from "node:url"

import { NetlifyDB } from "@netlify/database-dev"
import { Client } from "pg"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import type serverHandler from "../netlify/server/index"

const migrations = fileURLToPath(new URL("../netlify/database/migrations", import.meta.url))

let database: NetlifyDB
let client: Client
let handler: typeof serverHandler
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

  // Env vars must exist before the db client module is evaluated.
  const { db } = await import("@the-daily/db")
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
})
