import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { CalendarDays, ListTodo, Repeat2, type LucideIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { getDay, type DayView } from "@/lib/api"
import { formatClock, summarizeDay } from "@/lib/day"
import { useDaySelection } from "@/lib/day-selection"

export const Route = createFileRoute("/app/")({
  component: TimelinePage,
})

type Entry = {
  key: string
  title: string
  time: string
  meta: string
  icon: LucideIcon
  status: "open" | "done" | "missed"
  statusLabel: string | null
  sort: number
  group: number
}

function buildEntries(day: DayView): Entry[] {
  const entries: Entry[] = []

  for (const event of day.events) {
    if (event.isAllDay || !event.startsAt) {
      entries.push({
        key: `event-${event.id}`,
        title: event.title,
        time: "All day",
        meta: event.location ? `Event · ${event.location}` : "Event",
        icon: CalendarDays,
        status: "open",
        statusLabel: null,
        sort: Number.POSITIVE_INFINITY,
        group: 0,
      })
      continue
    }

    entries.push({
      key: `event-${event.id}`,
      title: event.title,
      time: formatClock(event.startsAt, day.timezone),
      meta: event.location ? `Event · ${event.location}` : "Event",
      icon: CalendarDays,
      status: "open",
      statusLabel: null,
      sort: Date.parse(event.startsAt),
      group: 0,
    })
  }

  for (const todo of day.todos) {
    entries.push({
      key: `todo-${todo.id}`,
      title: todo.title,
      time: "Anytime",
      meta: "To-do",
      icon: ListTodo,
      status: todo.completedAt ? "done" : todo.missed ? "missed" : "open",
      statusLabel: todo.completedAt ? "Done" : todo.missed ? "Missed" : null,
      sort: Number.POSITIVE_INFINITY,
      group: 1,
    })
  }

  for (const habit of day.habits) {
    entries.push({
      key: `habit-${habit.id}`,
      title: habit.name,
      time: "Anytime",
      meta: "Habit",
      icon: Repeat2,
      status: habit.ticked ? "done" : habit.missed ? "missed" : "open",
      statusLabel: habit.ticked ? "Checked off" : habit.missed ? "Missed" : null,
      sort: Number.POSITIVE_INFINITY,
      group: 2,
    })
  }

  return entries.sort((a, b) => (a.sort === b.sort ? a.group - b.group : a.sort - b.sort))
}

function TimelinePage() {
  const { date } = useDaySelection()
  const {
    data: day,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["day", date],
    queryFn: () => getDay(date ?? undefined),
  })

  if (isPending) {
    return (
      <main className="flex flex-col gap-6 p-4" aria-busy="true">
        <div className="h-32 animate-pulse rounded-2xl bg-primary/20 motion-reduce:animate-none" />
        <p className="sr-only">Loading your day</p>
      </main>
    )
  }

  if (isError || !day) {
    return (
      <main className="flex flex-col gap-4 p-4">
        <h1 className="sr-only">Timeline</h1>
        <p className="text-sm text-muted-foreground" role="alert">
          We could not load your day. Check your connection and try again.
        </p>
        <Button className="self-start" variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </main>
    )
  }

  const summary = summarizeDay(day)
  const entries = buildEntries(day)

  return (
    <main className="flex flex-col gap-6 p-4">
      <h1 className="sr-only">Timeline</h1>

      <section
        aria-labelledby="day-summary"
        className="rounded-2xl bg-primary p-4 text-primary-foreground"
      >
        <h2 id="day-summary" className="text-sm font-medium tracking-wide uppercase opacity-70">
          {summary.label}
        </h2>
        <p className="mt-2 font-heading text-2xl leading-snug font-medium">{summary.sentence}</p>
        {summary.signOff ? (
          <p className="mt-1.5 text-base text-primary-foreground/80">{summary.signOff}</p>
        ) : null}
      </section>

      <section className="flex flex-col gap-4">
        <h2 id="timeline" className="sr-only">
          Day timeline
        </h2>
        {entries.length === 0 ? (
          <p className="rounded-2xl bg-secondary p-5 text-sm text-muted-foreground">
            Nothing on the timeline yet. Add a to-do, habit, or event to get started.
          </p>
        ) : (
          <ol aria-labelledby="timeline" className="flex flex-col">
            {entries.map((entry, index) => {
              const isLast = index === entries.length - 1

              return (
                <li key={entry.key} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3">
                  <span
                    className={cn(
                      "pt-0.5 text-right text-[0.7rem] leading-5 tabular-nums",
                      entry.time === "Anytime" ? "text-muted-foreground" : "text-foreground/70"
                    )}
                  >
                    {entry.time}
                  </span>
                  <div
                    className={cn("relative border-l border-border pl-4", isLast ? "pb-0" : "pb-6")}
                  >
                    <span
                      className={cn(
                        "absolute top-1 -left-[5px] size-2.5 rounded-full ring-4 ring-background",
                        entry.status === "missed" ? "bg-destructive" : "bg-primary"
                      )}
                    />
                    <div className="flex items-start gap-2">
                      <entry.icon
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="text-sm font-medium break-words">{entry.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {entry.meta}
                          {entry.statusLabel ? ` · ${entry.statusLabel}` : null}
                        </p>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </main>
  )
}
