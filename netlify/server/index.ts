import type { Config, Context } from "@netlify/server"
import {
  buildIcs,
  checkinSchema,
  createItemSchema,
  importIcsSchema,
  itemKindSchema,
  parseIcs,
  updateItemSchema,
} from "../../packages/shared/src/index.ts"

import { auth } from "./auth.ts"
import {
  createItem,
  deleteItem,
  getItem,
  importEvents,
  listEvents,
  listItems,
  setCheckin,
  toCalendarEvent,
  updateItem,
} from "./items.ts"

const AUTH_PATH = "/api/auth"
const ITEM_ID = "([A-Za-z0-9_-]+)"

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  })
}

function calendar(body: string, filename: string): Response {
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  })
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

export default async function handler(request: Request, _context: Context): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname === AUTH_PATH || url.pathname.startsWith(`${AUTH_PATH}/`)) {
    return auth.handler(request)
  }

  if (!url.pathname.startsWith("/api/")) {
    return new Response("Not found", { status: 404 })
  }

  try {
    const session = await auth.api.getSession({ headers: request.headers })

    if (!session) {
      return json({ error: "Unauthorized" }, 401)
    }

    return await route(request, session.user.id, url)
  } catch (error) {
    console.error(error)
    return json({ error: "Internal server error" }, 500)
  }
}

async function route(request: Request, userId: string, url: URL): Promise<Response> {
  const { pathname } = url

  if (pathname === "/api/items") {
    if (request.method === "GET") {
      const kind = itemKindSchema.safeParse(url.searchParams.get("kind"))

      if (!kind.success) {
        return json({ error: "Invalid kind" }, 400)
      }

      return json({ items: await listItems(userId, kind.data) })
    }

    if (request.method === "POST") {
      const parsed = createItemSchema.safeParse(await readJson(request))

      if (!parsed.success) {
        return json({ error: "Invalid item", issues: parsed.error.issues }, 400)
      }

      return json(await createItem(userId, parsed.data), 201)
    }

    return json({ error: "Method not allowed" }, 405)
  }

  if (pathname === "/api/events/export" && request.method === "GET") {
    const events = await listEvents(userId)

    return calendar(buildIcs(events.map(toCalendarEvent)), "the-daily-events.ics")
  }

  if (pathname === "/api/events/import" && request.method === "POST") {
    const parsed = importIcsSchema.safeParse(await readJson(request))

    if (!parsed.success) {
      return json({ error: "Invalid import payload" }, 400)
    }

    const { events, skipped } = parseIcs(parsed.data.ics)
    const result = await importEvents(userId, events)

    return json({ ...result, skipped: result.skipped + skipped }, 201)
  }

  const checkinMatch = pathname.match(new RegExp(`^/api/items/${ITEM_ID}/checkins$`))

  if (checkinMatch?.[1]) {
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405)
    }

    const parsed = checkinSchema.safeParse(await readJson(request))

    if (!parsed.success) {
      return json({ error: "Invalid check-in" }, 400)
    }

    const result = await setCheckin(userId, checkinMatch[1], parsed.data.day, true)

    if (result === "not_found") {
      return json({ error: "Not found" }, 404)
    }

    if (result === "not_habit") {
      return json({ error: "Not a habit" }, 400)
    }

    return json({ day: parsed.data.day }, 201)
  }

  const checkinDayMatch = pathname.match(
    new RegExp(`^/api/items/${ITEM_ID}/checkins/(\\d{4}-\\d{2}-\\d{2})$`)
  )

  if (checkinDayMatch?.[1] && checkinDayMatch[2]) {
    if (request.method !== "DELETE") {
      return json({ error: "Method not allowed" }, 405)
    }

    const result = await setCheckin(userId, checkinDayMatch[1], checkinDayMatch[2], false)

    if (result === "not_found") {
      return json({ error: "Not found" }, 404)
    }

    if (result === "not_habit") {
      return json({ error: "Not a habit" }, 400)
    }

    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
  }

  const icsMatch = pathname.match(new RegExp(`^/api/items/${ITEM_ID}/ics$`))

  if (icsMatch?.[1]) {
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405)
    }

    const item = await getItem(userId, icsMatch[1])

    if (!item || item.kind !== "event") {
      return json({ error: "Not found" }, 404)
    }

    return calendar(buildIcs([toCalendarEvent(item)]), "event.ics")
  }

  const itemMatch = pathname.match(new RegExp(`^/api/items/${ITEM_ID}$`))

  if (itemMatch?.[1]) {
    if (request.method === "PATCH") {
      const parsed = updateItemSchema.safeParse(await readJson(request))

      if (!parsed.success) {
        return json({ error: "Invalid item", issues: parsed.error.issues }, 400)
      }

      const result = await updateItem(userId, itemMatch[1], parsed.data)

      if (result.error === "not_found") {
        return json({ error: "Not found" }, 404)
      }

      if (result.error === "invalid_range") {
        return json({ error: "Event ends before it starts" }, 400)
      }

      return json(result.item)
    }

    if (request.method === "DELETE") {
      const deleted = await deleteItem(userId, itemMatch[1])

      return deleted
        ? new Response(null, {
            status: 204,
            headers: { "cache-control": "no-store" },
          })
        : json({ error: "Not found" }, 404)
    }

    return json({ error: "Method not allowed" }, 405)
  }

  return json({ error: "Not found" }, 404)
}

export const config: Config = {
  path: "/api/*",
}
