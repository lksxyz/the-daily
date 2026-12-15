import { HttpError } from "../lib/http.ts"
import { addDays, isDay, todayIn } from "../lib/time.ts"
import { listEventsForDay, type EventView } from "./events.ts"
import { listHabitOccurrences, type HabitOccurrenceView } from "./habits.ts"
import { listTodos, type TodoView } from "./todos.ts"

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

export async function getDay(
  userId: string,
  timeZone: string,
  requestedDate?: string | null
): Promise<DayView> {
  const today = todayIn(timeZone)
  const date = requestedDate ?? today

  if (!isDay(date)) {
    throw new HttpError(400, "date must be a YYYY-MM-DD date")
  }

  if (date > today) {
    throw new HttpError(400, "Future Days are not available")
  }

  const isToday = date === today
  const [todos, habits, events, tomorrowEvents] = await Promise.all([
    listTodos(userId, date, today),
    listHabitOccurrences(userId, date, today),
    listEventsForDay(userId, date, timeZone),
    isToday ? listEventsForDay(userId, addDays(today, 1), timeZone) : Promise.resolve([]),
  ])

  return {
    date,
    today,
    timezone: timeZone,
    isToday,
    isPast: date < today,
    todos,
    habits,
    events,
    tomorrowEvents,
  }
}
