import type { DayView, EventView } from "./api"

export type DayLineItem = {
  id: string
  text: string
  done: boolean
}

export type DayLine = {
  kind: "todo" | "habit" | "event" | null
  label: string | null
  items: DayLineItem[]
}

export type DaySummary = {
  heading: string
  lines: DayLine[]
  done: number
  total: number
}

export function formatDayHeading(day: string, withYear: boolean): string {
  const date = new Date(`${day}T00:00:00Z`)
  const weekday = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  }).format(date)
  const monthDay = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date)

  return `${weekday}, ${monthDay}`
}

export function sortEvents(events: EventView[]): EventView[] {
  return [...events].sort((a, b) => {
    const aTime = a.isAllDay || !a.startsAt ? Number.POSITIVE_INFINITY : Date.parse(a.startsAt)
    const bTime = b.isAllDay || !b.startsAt ? Number.POSITIVE_INFINITY : Date.parse(b.startsAt)

    return aTime === bTime ? 0 : aTime - bTime
  })
}

export function isEventDone(event: EventView, today: string, now: number): boolean {
  if (event.isAllDay) {
    return event.endDate !== null && event.endDate <= today
  }

  return event.endsAt !== null && Date.parse(event.endsAt) <= now
}

function inlineTitle(value: string): string {
  const title = value.trim().replace(/[.!?]+$/, "")

  return /^[A-Z][a-z]/.test(title) ? title[0].toLowerCase() + title.slice(1) : title
}

export function summarizeDay(day: DayView, now: number): DaySummary {
  const events = sortEvents(day.events)
  const total = day.todos.length + day.habits.length + events.length
  const done =
    day.todos.filter((todo) => todo.completedAt).length +
    day.habits.filter((habit) => habit.ticked).length +
    events.filter((event) => isEventDone(event, day.today, now)).length

  const groups: DayLine[] = []

  if (day.todos.length > 0) {
    groups.push({
      kind: "todo",
      label: day.isPast ? "I planned to" : "Today I want to",
      items: day.todos.map((todo) => ({
        id: todo.id,
        text: inlineTitle(todo.title),
        done: todo.completedAt !== null,
      })),
    })
  }

  if (day.habits.length > 0) {
    groups.push({
      kind: "habit",
      label: day.isPast ? "Habits I planned to check off:" : "Habits to check off:",
      items: day.habits.map((habit) => ({
        id: habit.id,
        text: inlineTitle(habit.name),
        done: habit.ticked,
      })),
    })
  }

  if (events.length > 0) {
    groups.push({
      kind: "event",
      label: day.isPast ? "Events I planned to make it to:" : "Events on the calendar:",
      items: events.map((event) => ({
        id: event.id,
        text: inlineTitle(event.title),
        done: isEventDone(event, day.today, now),
      })),
    })
  }

  const heading = formatDayHeading(day.date, day.date.slice(0, 4) !== day.today.slice(0, 4))

  if (total === 0) {
    const fallback = day.isPast
      ? "Nothing was planned that day."
      : "Nothing planned today. Take it easy."

    return {
      heading,
      lines: [{ kind: null, label: null, items: [{ id: "", text: fallback, done: false }] }],
      done,
      total,
    }
  }

  return { heading, lines: groups, done, total }
}

export function formatClock(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(new Date(iso))
}
