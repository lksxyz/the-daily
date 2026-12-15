import type { DayView } from "./api"

export type DaySummary = {
  label: string
  sentence: string
  signOff: string | null
}

function countOf(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

function joinList(parts: string[]): string {
  if (parts.length <= 1) {
    return parts[0] ?? ""
  }

  if (parts.length === 2) {
    return `${parts[0]} and ${parts[1]}`
  }

  return `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

function formatDate(day: string, withYear: boolean): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`))
}

export function summarizeDay(day: DayView): DaySummary {
  const label = day.isToday
    ? "Today"
    : day.date === addDays(day.today, -1)
      ? "Yesterday"
      : formatDate(day.date, day.date.slice(0, 4) !== day.today.slice(0, 4))

  const todos = day.todos.filter((todo) => !todo.completedAt).length
  const habits = day.habits.filter((habit) => !habit.ticked).length
  const events = day.events.length

  const parts: string[] = []

  if (todos > 0) {
    parts.push(countOf(todos, "to-do", "to-dos"))
  }

  if (habits > 0) {
    parts.push(countOf(habits, "habit to check off", "habits to check off"))
  }

  if (events > 0) {
    parts.push(
      countOf(
        events,
        day.isPast ? "event" : "event to attend",
        day.isPast ? "events" : "events to attend"
      )
    )
  }

  if (parts.length === 0) {
    return {
      label,
      sentence: day.isPast ? "Nothing was scheduled." : "Nothing scheduled.",
      signOff: day.isPast ? null : "Have a nice day.",
    }
  }

  return {
    label,
    sentence: `${day.isPast ? "You had" : "You have"} ${joinList(parts)}.`,
    signOff: day.isPast ? null : "Have a nice day.",
  }
}

export function formatClock(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(new Date(iso))
}
