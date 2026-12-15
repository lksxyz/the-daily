import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { CalendarDays, ListTodo, Repeat2, type LucideIcon } from "lucide-react"
import { cn } from "cn"

import { entityTone, MetaSeparator } from "@/components/app-ui"
import { Badge } from "@/components/reui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Frame, FramePanel } from "@/components/reui/frame"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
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
  kind: string
  detail: string | null
  icon: LucideIcon
  tone: keyof typeof entityTone
  status: "open" | "done" | "missed"
  statusLabel: string | null
  sort: number
  group: number
}

function buildEntries(day: DayView): Entry[] {
  const entries: Entry[] = []

  for (const event of day.events) {
    const allDay = event.isAllDay || !event.startsAt
    entries.push({
      key: `event-${event.id}`,
      title: event.title,
      time: allDay ? "All day" : formatClock(event.startsAt!, day.timezone),
      kind: "Event",
      detail: event.location,
      icon: CalendarDays,
      tone: "event",
      status: "open",
      statusLabel: null,
      sort: allDay ? Number.POSITIVE_INFINITY : Date.parse(event.startsAt!),
      group: 0,
    })
  }

  for (const todo of day.todos) {
    entries.push({
      key: `todo-${todo.id}`,
      title: todo.title,
      time: "Anytime",
      kind: "Todo",
      detail: null,
      icon: ListTodo,
      tone: "todo",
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
      kind: "Habit",
      detail: null,
      icon: Repeat2,
      tone: "habit",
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
      <main className="flex flex-1 flex-col gap-3 p-3" aria-busy="true">
        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-6 w-4/5" />
            <Skeleton className="h-4 w-1/3" />
          </FramePanel>
        </Frame>
        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-4">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            ))}
          </FramePanel>
        </Frame>
        <p className="sr-only">Loading your day</p>
      </main>
    )
  }

  if (isError || !day) {
    return (
      <main className="flex flex-1 flex-col gap-3 p-3">
        <h1 className="sr-only">Timeline</h1>
        <Alert variant="destructive">
          <AlertTitle>Could not load your day</AlertTitle>
          <AlertDescription>Check your connection and try again.</AlertDescription>
        </Alert>
        <Button className="self-start" variant="outline" size="sm" onClick={() => refetch()}>
          Try again
        </Button>
      </main>
    )
  }

  const summary = summarizeDay(day)
  const entries = buildEntries(day)

  return (
    <main className="flex flex-1 flex-col gap-3 p-3">
      <h1 className="sr-only">Timeline</h1>

      <Frame spacing="default">
        <FramePanel>
          <section aria-labelledby="day-summary" className="flex flex-col gap-0.5">
            <h2
              id="day-summary"
              className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              {summary.label}
            </h2>
            <p className="font-heading text-lg leading-snug font-semibold tracking-tight">
              {summary.sentence}
            </p>
            {summary.signOff ? (
              <p className="text-sm text-muted-foreground">{summary.signOff}</p>
            ) : null}
          </section>
        </FramePanel>
      </Frame>

      <Frame spacing="default">
        <FramePanel>
          <section aria-labelledby="timeline" className="flex flex-col gap-4">
            <h2 id="timeline" className="text-sm font-semibold">
              Timeline
            </h2>
            {entries.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ListTodo />
                  </EmptyMedia>
                  <EmptyTitle>Nothing on the timeline yet</EmptyTitle>
                  <EmptyDescription>Add a to-do, habit, or event to get started.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button nativeButton={false} render={<Link to="/app/todo" />} size="sm">
                    Add a todo
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <ol className="flex flex-col">
                {entries.map((entry, index) => {
                  const isLast = index === entries.length - 1

                  return (
                    <li key={entry.key} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3">
                      <span className="pt-0.5 text-right text-xs leading-5 text-muted-foreground tabular-nums">
                        {entry.time}
                      </span>
                      <div
                        className={cn("relative border-l border-border pl-4", isLast ? "" : "pb-5")}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute top-1 -left-[5px] size-2.5 rounded-full ring-4 ring-card",
                            entityTone[entry.tone].dot
                          )}
                        />
                        <div className="flex items-start gap-2">
                          <entry.icon
                            aria-hidden="true"
                            className={cn("mt-0.5 size-4 shrink-0", entityTone[entry.tone].icon)}
                          />
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <p className="text-sm font-medium break-words">{entry.title}</p>
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <span>{entry.kind}</span>
                              {entry.detail ? (
                                <>
                                  <MetaSeparator />
                                  <span className="truncate">{entry.detail}</span>
                                </>
                              ) : null}
                              {entry.statusLabel ? (
                                <>
                                  <MetaSeparator />
                                  <Badge
                                    variant={
                                      entry.status === "missed"
                                        ? "destructive-light"
                                        : "success-light"
                                    }
                                  >
                                    {entry.statusLabel}
                                  </Badge>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </FramePanel>
      </Frame>
    </main>
  )
}
