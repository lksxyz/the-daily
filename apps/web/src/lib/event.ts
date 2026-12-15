import type { EventView } from "@/lib/api"
import {
  dateInTimeZone,
  instantFromLocalDateTime,
  nextHourSlotInTimeZone,
} from "@/lib/timezone"

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

export function eventStartDay(event: EventView, timeZone: string): string {
  if (event.isAllDay) {
    return event.startDate ?? ""
  }

  return event.startsAt ? dateInTimeZone(new Date(event.startsAt), timeZone) : ""
}

export function eventEnded(event: EventView, today: string, timeZone: string): boolean {
  if (event.isAllDay) {
    return (event.endDate ?? event.startDate ?? "") <= today
  }

  const end = event.endsAt ? new Date(event.endsAt).getTime() : Number.NaN
  const todayStart = new Date(instantFromLocalDateTime(`${today}T00:00`, timeZone)).getTime()

  return Number.isFinite(end) && end <= todayStart
}

export function formatDayLabel(day: string, today: string): string {
  if (day === today) {
    return "Today"
  }

  if (day === addDays(today, 1)) {
    return "Tomorrow"
  }

  if (day === addDays(today, -1)) {
    return "Yesterday"
  }

  return dayFormatter.format(new Date(`${day}T00:00:00Z`))
}

export function formatShortDate(day: string): string {
  return shortDateFormatter.format(new Date(`${day}T00:00:00Z`))
}

export function formatEventWhen(event: EventView, timeZone: string): string {
  if (event.isAllDay) {
    const startDate = event.startDate ?? ""
    const endDate = event.endDate ? addDays(event.endDate, -1) : startDate

    if (!startDate) {
      return "All day"
    }

    return endDate && endDate !== startDate
      ? `All day · ${formatShortDate(startDate)} – ${formatShortDate(endDate)}`
      : "All day"
  }

  if (!event.startsAt) {
    return "Timed event"
  }

  const start = new Date(event.startsAt)
  const end = event.endsAt ? new Date(event.endsAt) : start
  const startDay = dateInTimeZone(start, timeZone)
  const endDay = dateInTimeZone(end, timeZone)
  const formatter = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  })
  const startLabel = formatter.format(start)
  const endLabel = formatter.format(end)

  if (startDay !== endDay) {
    return `${startLabel} – ${formatShortDate(endDay)} ${endLabel}`
  }

  return `${startLabel} – ${endLabel}`
}

function compactUtc(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
}

export function googleCalendarUrl(event: EventView, timeZone: string): string {
  const params = new URLSearchParams({ action: "TEMPLATE", text: event.title })

  if (event.isAllDay) {
    const start = event.startDate?.replaceAll("-", "")
    const end = event.endDate?.replaceAll("-", "")

    if (start && end) {
      params.set("dates", `${start}/${end}`)
    }
  } else if (event.startsAt) {
    const start = new Date(event.startsAt)
    const end = new Date(event.endsAt ?? event.startsAt)
    params.set("dates", `${compactUtc(start)}/${compactUtc(end)}`)
  }

  params.set("ctz", timeZone)

  if (event.location) {
    params.set("location", event.location)
  }

  if (event.notes) {
    params.set("details", event.notes)
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export type EventGroup = {
  day: string
  events: EventView[]
}

export function groupEvents(
  events: EventView[],
  today: string,
  order: "asc" | "desc",
  timeZone: string
): EventGroup[] {
  const groups = new Map<string, EventView[]>()

  for (const event of events) {
    const startDay = eventStartDay(event, timeZone)
    const day = order === "asc" && startDay < today ? today : startDay
    const group = groups.get(day)

    if (group) {
      group.push(event)
    } else {
      groups.set(day, [event])
    }
  }

  return [...groups.entries()]
    .sort(([left], [right]) =>
      order === "asc" ? left.localeCompare(right) : right.localeCompare(left)
    )
    .map(([day, group]) => ({
      day,
      events: group.sort((left, right) => {
        if (left.isAllDay !== right.isAllDay) {
          return left.isAllDay ? -1 : 1
        }

        const leftTime = left.startsAt ? new Date(left.startsAt).getTime() : 0
        const rightTime = right.startsAt ? new Date(right.startsAt).getTime() : 0

        return order === "asc" ? leftTime - rightTime : rightTime - leftTime
      }),
    }))
}

export function defaultEventSlotInTimeZone(
  timeZone: string,
  date: string,
  today: string
): { startsAt: string; endsAt: string } {
  if (date === today) {
    return nextHourSlotInTimeZone(timeZone)
  }

  return {
    startsAt: `${date}T09:00`,
    endsAt: `${date}T10:00`,
  }
}
