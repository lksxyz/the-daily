import { getPlannerTimeZone } from "@/lib/timezone"
import { getTurnstileToken } from "@/lib/turnstile"

export type TodoView = {
  id: string
  title: string
  note: string | null
  completedAt: string | null
  missed: boolean
}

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

export type DayView = {
  date: string
  today: string
  timezone: string
  isToday: boolean
  isPast: boolean
  todos: TodoView[]
  habits: HabitOccurrenceView[]
  events: EventView[]
  tomorrowEvents: EventView[]
}

export type ImportResult = {
  added: number
  skipped: number
  failed: number
}

export type TodoInput = {
  title: string
  note?: string | null
}

export type TodoPatch = {
  title?: string
  note?: string | null
  completed?: boolean
}

export type HabitInput = {
  name: string
  weekdays: number[]
}

export type HabitPatch = {
  name?: string
  weekdays?: number[]
}

export type TimedEventInput = {
  title: string
  isAllDay?: false
  startsAt: string
  endsAt?: string
  location?: string | null
  notes?: string | null
}

export type AllDayEventInput = {
  title: string
  isAllDay: true
  startDate: string
  endDate?: string
  location?: string | null
  notes?: string | null
}

export type EventInput = TimedEventInput | AllDayEventInput

export type EventPatch = {
  title?: string
  isAllDay?: boolean
  startsAt?: string
  endsAt?: string
  startDate?: string
  endDate?: string
  location?: string | null
  notes?: string | null
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

function timeZone(): string {
  return getPlannerTimeZone()
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set("x-timezone", timeZone())

  const method = (init.method ?? "GET").toUpperCase()

  if (method !== "GET" && method !== "HEAD") {
    const captchaToken = await getTurnstileToken()

    if (captchaToken) {
      headers.set("x-captcha-response", captchaToken)
    }
  }

  if (init.body !== undefined && !(init.body instanceof FormData)) {
    headers.set("content-type", "application/json")
  }

  const response = await fetch(path, { ...init, headers })

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const message =
      payload !== null &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : `Request failed (${response.status})`

    throw new ApiError(response.status, message)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

export function getDay(date?: string): Promise<DayView> {
  return request(date ? `/api/day?date=${encodeURIComponent(date)}` : "/api/day")
}

export function createTodo(input: TodoInput): Promise<TodoView> {
  return request("/api/todos", { method: "POST", body: JSON.stringify(input) })
}

export function updateTodo(id: string, patch: TodoPatch): Promise<TodoView> {
  return request(`/api/todos/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  })
}

export function deleteTodo(id: string): Promise<void> {
  return request(`/api/todos/${encodeURIComponent(id)}`, { method: "DELETE" })
}

export function listHabits(): Promise<HabitView[]> {
  return request("/api/habits")
}

export function createHabit(input: HabitInput): Promise<HabitView> {
  return request("/api/habits", { method: "POST", body: JSON.stringify(input) })
}

export function getHabitDetail(id: string, from?: string, to?: string): Promise<HabitDetailView> {
  const params = new URLSearchParams()

  if (from) {
    params.set("from", from)
  }

  if (to) {
    params.set("to", to)
  }

  const query = params.toString()

  return request(`/api/habits/${encodeURIComponent(id)}${query ? `?${query}` : ""}`)
}

export function updateHabit(id: string, patch: HabitPatch): Promise<HabitView> {
  return request(`/api/habits/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  })
}

export function deleteHabit(id: string): Promise<void> {
  return request(`/api/habits/${encodeURIComponent(id)}`, { method: "DELETE" })
}

export function archiveHabit(id: string): Promise<HabitView> {
  return request(`/api/habits/${encodeURIComponent(id)}/archive`, { method: "POST" })
}

export function restoreHabit(id: string): Promise<HabitView> {
  return request(`/api/habits/${encodeURIComponent(id)}/restore`, { method: "POST" })
}

export function tickHabit(id: string, day: string): Promise<TickResult> {
  return request(`/api/habits/${encodeURIComponent(id)}/ticks/${encodeURIComponent(day)}`, {
    method: "PUT",
  })
}

export function untickHabit(id: string, day: string): Promise<TickResult> {
  return request(`/api/habits/${encodeURIComponent(id)}/ticks/${encodeURIComponent(day)}`, {
    method: "DELETE",
  })
}

export function createEvent(input: EventInput): Promise<EventView> {
  return request("/api/events", { method: "POST", body: JSON.stringify(input) })
}

export function updateEvent(id: string, patch: EventPatch): Promise<EventView> {
  return request(`/api/events/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  })
}

export function deleteEvent(id: string): Promise<void> {
  return request(`/api/events/${encodeURIComponent(id)}`, { method: "DELETE" })
}

export function listEvents(from: string, to: string): Promise<EventView[]> {
  const params = new URLSearchParams({ from, to })

  return request(`/api/events?${params.toString()}`)
}

export function importEvents(file: File): Promise<ImportResult> {
  const form = new FormData()
  form.append("file", file)

  return request("/api/events/import", { method: "POST", body: form })
}

export async function exportEvents(): Promise<Blob> {
  const response = await fetch("/api/events/export", { headers: { "x-timezone": timeZone() } })

  if (!response.ok) {
    throw new ApiError(response.status, "Events could not be exported")
  }

  return response.blob()
}
