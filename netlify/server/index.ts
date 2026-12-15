import type { Config, Context } from "@netlify/server"

import { auth } from "./auth.ts"
import { errorResponse, HttpError, json, readJson } from "./lib/http.ts"
import { requireUserId } from "./lib/session.ts"
import { isDay, timezoneFromRequest } from "./lib/time.ts"
import { requireTurnstile } from "./lib/turnstile.ts"
import { getDay } from "./services/day.ts"
import { createEvent, deleteEvent, listEventsInRange, updateEvent } from "./services/events.ts"
import {
  archiveHabit,
  createHabit,
  deleteHabit,
  getHabitDetail,
  listHabits,
  restoreHabit,
  tickHabit,
  untickHabit,
  updateHabit,
} from "./services/habits.ts"
import { exportEvents, importEvents } from "./services/ics.ts"
import { createTodo, deleteTodo, updateTodo } from "./services/todos.ts"

const AUTH_PATH = "/api/auth"
const MAX_IMPORT_BYTES = 5 * 1024 * 1024

function noContent(): Response {
  return new Response(null, { status: 204 })
}

export async function routeRequest(
  request: Request,
  url: URL,
  userId: string,
  timeZone: string
): Promise<Response> {
  const method = request.method
  const path = url.pathname

  if (method === "GET" && path === "/api/day") {
    return json(await getDay(userId, timeZone, url.searchParams.get("date")))
  }

  if (method === "POST" && path === "/api/todos") {
    return json(await createTodo(userId, timeZone, await readJson(request)), 201)
  }

  const todoMatch = /^\/api\/todos\/([^/]+)$/.exec(path)

  if (todoMatch) {
    const id = decodeURIComponent(todoMatch[1] ?? "")

    if (method === "PATCH") {
      return json(await updateTodo(userId, id, timeZone, await readJson(request)))
    }

    if (method === "DELETE") {
      await deleteTodo(userId, id, timeZone)
      return noContent()
    }
  }

  if (method === "GET" && path === "/api/habits") {
    return json(await listHabits(userId, timeZone))
  }

  if (method === "POST" && path === "/api/habits") {
    return json(await createHabit(userId, timeZone, await readJson(request)), 201)
  }

  const tickMatch = /^\/api\/habits\/([^/]+)\/ticks\/([^/]+)$/.exec(path)

  if (tickMatch) {
    const id = decodeURIComponent(tickMatch[1] ?? "")
    const day = decodeURIComponent(tickMatch[2] ?? "")

    if (!isDay(day)) {
      throw new HttpError(400, "date must be a YYYY-MM-DD date")
    }

    if (method === "PUT") {
      return json(await tickHabit(userId, id, timeZone, day))
    }

    if (method === "DELETE") {
      return json(await untickHabit(userId, id, timeZone, day))
    }
  }

  const habitActionMatch = /^\/api\/habits\/([^/]+)\/(archive|restore)$/.exec(path)

  if (habitActionMatch && method === "POST") {
    const id = decodeURIComponent(habitActionMatch[1] ?? "")
    const action = habitActionMatch[2]

    return json(
      action === "archive"
        ? await archiveHabit(userId, id, timeZone)
        : await restoreHabit(userId, id, timeZone)
    )
  }

  const habitMatch = /^\/api\/habits\/([^/]+)$/.exec(path)

  if (habitMatch) {
    const id = decodeURIComponent(habitMatch[1] ?? "")

    if (method === "GET") {
      return json(
        await getHabitDetail(
          userId,
          timeZone,
          id,
          url.searchParams.get("from"),
          url.searchParams.get("to")
        )
      )
    }

    if (method === "PATCH") {
      return json(await updateHabit(userId, id, timeZone, await readJson(request)))
    }

    if (method === "DELETE") {
      await deleteHabit(userId, id)
      return noContent()
    }
  }

  if (method === "GET" && path === "/api/events") {
    return json(
      await listEventsInRange(
        userId,
        timeZone,
        url.searchParams.get("from"),
        url.searchParams.get("to")
      )
    )
  }

  if (method === "POST" && path === "/api/events/import") {
    let form: FormData

    try {
      form = await request.formData()
    } catch {
      throw new HttpError(400, "Expected multipart form data")
    }

    const file = form.get("file")

    if (!file || typeof file === "string" || typeof file.text !== "function") {
      throw new HttpError(400, "file is required")
    }

    if (file.size > MAX_IMPORT_BYTES) {
      throw new HttpError(413, "file is too large")
    }

    return json(await importEvents(userId, timeZone, await file.text()))
  }

  if (method === "GET" && path === "/api/events/export") {
    return new Response(await exportEvents(userId), {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": 'attachment; filename="the-daily.ics"',
      },
    })
  }

  const eventMatch = /^\/api\/events\/([^/]+)$/.exec(path)

  if (eventMatch) {
    const id = decodeURIComponent(eventMatch[1] ?? "")

    if (method === "PATCH") {
      return json(await updateEvent(userId, id, timeZone, await readJson(request)))
    }

    if (method === "DELETE") {
      await deleteEvent(userId, id, timeZone)
      return noContent()
    }
  }

  if (method === "POST" && path === "/api/events") {
    return json(await createEvent(userId, timeZone, await readJson(request)), 201)
  }

  throw new HttpError(404, "Not found")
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
    const userId = await requireUserId(request)
    const timeZone = timezoneFromRequest(request, url)

    if (!["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase())) {
      await requireTurnstile(request)
    }

    return await routeRequest(request, url, userId, timeZone)
  } catch (error) {
    return errorResponse(error)
  }
}

export const config: Config = {
  path: "/api/*",
}
