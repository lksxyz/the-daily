import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { CalendarPlus, Check, Play } from "lucide-react"
import { Fragment, useEffect, useState, type ReactNode } from "react"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { getDay, tickHabit, untickHabit, updateTodo, type DayView } from "@/lib/api"
import { summarizeDay } from "@/lib/day-v2"
import { useDaySelection } from "@/lib/day-selection"
import { googleCalendarUrl } from "@/lib/event"
import { usePomodoro } from "@/lib/pomodoro"
import { useTimeZone } from "@/lib/timezone"

export const Route = createFileRoute("/app-v2/")({
  component: TimelinePage,
})

const LIVE_TICK_MS = 30_000

function useCurrentTime(fallback: number): number {
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    const update = () => setNow(new Date().getTime())

    update()
    const id = window.setInterval(update, LIVE_TICK_MS)

    return () => window.clearInterval(id)
  }, [])

  return now ?? fallback
}

function ItemPopover({
  label,
  punctuation,
  open,
  onOpenChange,
  triggerClassName,
  children,
}: {
  label: string
  punctuation?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  triggerClassName: string
  children: ReactNode
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        nativeButton={false}
        render={<span />}
        className={triggerClassName}
        aria-label={label}
      >
        {label}
        {punctuation ? <span aria-hidden="true">{punctuation}</span> : null}
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6}>
        {children}
      </PopoverContent>
    </Popover>
  )
}

function DaySkeleton() {
  return (
    <main className="flex flex-1 flex-col gap-4 p-3" aria-busy="true">
      <h1 className="sr-only">Timeline</h1>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-36" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      </div>
      <Skeleton className="h-3 w-20" />
      <p className="sr-only" role="status">
        Loading your day
      </p>
    </main>
  )
}

function TimelinePage() {
  const { date } = useDaySelection()
  const queryClient = useQueryClient()
  const pomodoro = usePomodoro()
  const { timeZone } = useTimeZone()
  const [openItemId, setOpenItemId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<{ key: string; message: string } | null>(null)
  const {
    data: day,
    isPending,
    isError,
    refetch,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ["day", date],
    queryFn: () => getDay(date ?? undefined),
  })
  const now = useCurrentTime(dataUpdatedAt)

  const toggleTodoMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean; key: string }) =>
      updateTodo(id, { completed }),
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: ["day", date] })
      const previous = queryClient.getQueryData<DayView>(["day", date])

      queryClient.setQueryData<DayView>(["day", date], (current) => {
        if (!current) return current

        return {
          ...current,
          todos: current.todos.map((todo) =>
            todo.id === id
              ? {
                  ...todo,
                  completedAt: completed ? new Date().toISOString() : null,
                }
              : todo
          ),
        }
      })

      return { previous }
    },
    onSuccess: (_updated, variables) => {
      if (variables.completed) {
        pomodoro.stopForTodo(variables.id)
      }
      setOpenItemId((current) => (current === variables.key ? null : current))
      setActionError((current) => (current?.key === variables.key ? null : current))
      queryClient.invalidateQueries({ queryKey: ["day"] })
    },
    onError: (error, variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData<DayView>(["day", date], context.previous)
      }
      setActionError({
        key: variables.key,
        message: error instanceof Error ? error.message : "Todo could not be updated.",
      })
      queryClient.invalidateQueries({ queryKey: ["day", date] })
    },
  })

  const tickHabitMutation = useMutation({
    mutationFn: ({
      id,
      day: dayDate,
      currentlyTicked,
    }: {
      id: string
      day: string
      currentlyTicked: boolean
      key: string
    }) => (currentlyTicked ? untickHabit(id, dayDate) : tickHabit(id, dayDate)),
    onMutate: async ({ id, currentlyTicked }) => {
      await queryClient.cancelQueries({ queryKey: ["day", date] })
      const previous = queryClient.getQueryData<DayView>(["day", date])

      queryClient.setQueryData<DayView>(["day", date], (current) => {
        if (!current) return current

        return {
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === id ? { ...habit, ticked: !currentlyTicked, missed: false } : habit
          ),
        }
      })

      return { previous }
    },
    onSuccess: (result, variables) => {
      queryClient.setQueryData<DayView>(["day", date], (current) => {
        if (!current) return current

        return {
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === variables.id
              ? { ...habit, ticked: result.ticked, missed: false, streak: result.streak }
              : habit
          ),
        }
      })
      setOpenItemId((current) => (current === variables.key ? null : current))
      setActionError((current) => (current?.key === variables.key ? null : current))
      queryClient.invalidateQueries({ queryKey: ["habits"] })
      queryClient.invalidateQueries({ queryKey: ["habit", variables.id] })
    },
    onError: (error, variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData<DayView>(["day", date], context.previous)
      }
      setActionError({
        key: variables.key,
        message: error instanceof Error ? error.message : "Habit could not be updated.",
      })
      queryClient.invalidateQueries({ queryKey: ["day", date] })
    },
  })

  function handleOpenChange(key: string, nextOpen: boolean) {
    setOpenItemId(nextOpen ? key : null)
    if (nextOpen) setActionError(null)
  }

  if (isPending) {
    return <DaySkeleton />
  }

  if (isError || !day) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-3">
        <h1 className="sr-only">Timeline</h1>
        <Alert variant="destructive">
          <AlertTitle>Could not load your day</AlertTitle>
          <AlertDescription>Check your connection and try again.</AlertDescription>
        </Alert>
        <Button
          type="button"
          className="self-start"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
        >
          Try again
        </Button>
      </main>
    )
  }

  const summary = summarizeDay(day, now)
  const isEmpty = summary.total === 0

  return (
    <main className="flex flex-1 flex-col gap-4 p-5">
      <section aria-labelledby="day-heading" className="flex flex-col gap-2">
        <h1
          id="day-heading"
          className="font-heading text-sm font-medium tracking-tight text-foreground/[0.5216]"
        >
          {summary.heading}
        </h1>
        <div className="flex flex-col gap-3">
          {summary.lines.map((line) => (
            <p
              key={line.label ?? line.items[0]?.text}
              className="font-heading text-4xl leading-tight font-normal tracking-[-0.4px] break-words text-pretty"
            >
              {line.kind ? (
                <>
                  {line.label ? (
                    <span className="text-foreground/[0.5216]">{line.label} </span>
                  ) : null}
                  {line.items.map((item, index) => {
                    const itemKey = `${line.kind}:${item.id}`
                    const isLast = index === line.items.length - 1
                    const punctuation = !isLast && line.items.length > 2 ? "," : undefined
                    const connector = isLast
                      ? null
                      : line.items.length === 2 || index === line.items.length - 2
                        ? " and "
                        : " "
                    const triggerClassName = cn(
                      "inline cursor-pointer font-semibold underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                      item.done
                        ? "text-foreground/[0.5216] line-through"
                        : "text-foreground underline decoration-transparent hover:decoration-current focus-visible:decoration-current active:text-foreground/70"
                    )
                    const todo =
                      line.kind === "todo"
                        ? day.todos.find((value) => value.id === item.id)
                        : undefined
                    const habit =
                      line.kind === "habit"
                        ? day.habits.find((value) => value.id === item.id)
                        : undefined
                    const event =
                      line.kind === "event"
                        ? day.events.find((value) => value.id === item.id)
                        : undefined
                    const todoPending =
                      toggleTodoMutation.isPending && toggleTodoMutation.variables?.id === item.id
                    const habitPending =
                      tickHabitMutation.isPending && tickHabitMutation.variables?.id === item.id
                    const focusing = Boolean(
                      todo && pomodoro.timer?.todoId === todo.id && pomodoro.timer.running
                    )
                    const error =
                      actionError?.key === itemKey ? (
                        <p role="alert" className="text-xs text-destructive">
                          {actionError.message}
                        </p>
                      ) : null

                    return (
                      <Fragment key={item.id}>
                        {todo ? (
                          <ItemPopover
                            label={item.text}
                            punctuation={punctuation}
                            open={openItemId === itemKey}
                            onOpenChange={(next) => handleOpenChange(itemKey, next)}
                            triggerClassName={triggerClassName}
                          >
                            <PopoverHeader>
                              <PopoverTitle className="break-words">{todo.title}</PopoverTitle>
                              <PopoverDescription>
                                {!day.isToday
                                  ? "Only today can be changed."
                                  : todo.completedAt
                                    ? "Completed. Mark it open again if needed."
                                    : "Check it off or start a focus session."}
                              </PopoverDescription>
                            </PopoverHeader>
                            <div className="flex flex-col gap-2">
                              <Button
                                type="button"
                                size="lg"
                                variant={todo.completedAt ? "outline" : "default"}
                                className="w-full justify-start"
                                disabled={!day.isToday || todoPending}
                                onClick={() =>
                                  toggleTodoMutation.mutate({
                                    id: todo.id,
                                    completed: todo.completedAt === null,
                                    key: itemKey,
                                  })
                                }
                              >
                                <Check aria-hidden="true" />
                                {todo.completedAt ? "Mark not done" : "Mark done"}
                              </Button>
                              {!todo.completedAt ? (
                                <Button
                                  type="button"
                                  size="lg"
                                  variant="outline"
                                  className="w-full justify-start"
                                  disabled={!day.isToday || todoPending || focusing}
                                  onClick={() => {
                                    pomodoro.startFocus({ id: todo.id, title: todo.title })
                                    setOpenItemId(null)
                                  }}
                                >
                                  <Play aria-hidden="true" />
                                  {pomodoro.timer?.todoId === todo.id ? "Focusing" : "Focus 25 min"}
                                </Button>
                              ) : null}
                            </div>
                            {error}
                          </ItemPopover>
                        ) : habit ? (
                          <ItemPopover
                            label={item.text}
                            punctuation={punctuation}
                            open={openItemId === itemKey}
                            onOpenChange={(next) => handleOpenChange(itemKey, next)}
                            triggerClassName={triggerClassName}
                          >
                            <PopoverHeader>
                              <PopoverTitle className="break-words">{habit.name}</PopoverTitle>
                              <PopoverDescription>
                                {!day.isToday
                                  ? "Only today can be changed."
                                  : habit.ticked
                                    ? "Checked off. You can undo it."
                                    : "Check off for today."}
                              </PopoverDescription>
                            </PopoverHeader>
                            <Button
                              type="button"
                              size="lg"
                              variant={habit.ticked ? "outline" : "default"}
                              className="w-full justify-start"
                              disabled={!day.isToday || habitPending}
                              onClick={() =>
                                tickHabitMutation.mutate({
                                  id: habit.id,
                                  day: day.date,
                                  currentlyTicked: habit.ticked,
                                  key: itemKey,
                                })
                              }
                            >
                              <Check aria-hidden="true" />
                              {habit.ticked ? "Undo check-off" : "Check off"}
                            </Button>
                            {error}
                          </ItemPopover>
                        ) : event ? (
                          <ItemPopover
                            label={item.text}
                            punctuation={punctuation}
                            open={openItemId === itemKey}
                            onOpenChange={(next) => handleOpenChange(itemKey, next)}
                            triggerClassName={triggerClassName}
                          >
                            <PopoverHeader>
                              <PopoverTitle className="break-words">{event.title}</PopoverTitle>
                              <PopoverDescription>
                                Add this event to Google Calendar.
                              </PopoverDescription>
                            </PopoverHeader>
                            <Button
                              nativeButton={false}
                              render={
                                <a
                                  href={googleCalendarUrl(event, timeZone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => setOpenItemId(null)}
                                />
                              }
                              size="lg"
                              variant="outline"
                              className="w-full justify-start"
                            >
                              <CalendarPlus aria-hidden="true" />
                              Add to Google Calendar
                            </Button>
                          </ItemPopover>
                        ) : (
                          <span className="text-foreground/[0.5216]">{item.text}</span>
                        )}
                        {connector}
                      </Fragment>
                    )
                  })}
                </>
              ) : (
                <span className="text-foreground/[0.5216]">{line.items[0]?.text}</span>
              )}
            </p>
          ))}
        </div>
      </section>

      {isEmpty && !day.isPast ? (
        <Button
          nativeButton={false}
          render={<Link to="/app-v2/todo" />}
          size="sm"
          className="self-start"
        >
          Add a todo
        </Button>
      ) : null}

      {summary.total > 0 ? (
        <footer className="text-xs text-foreground/[0.5216] tabular-nums">
          {summary.done} of {summary.total} done
        </footer>
      ) : null}
    </main>
  )
}
