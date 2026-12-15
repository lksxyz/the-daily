import { Dialog } from "@base-ui/react/dialog"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { Check, ChevronRight, Plus, X } from "lucide-react"
import { useLayoutEffect, useRef, useState, type FormEvent } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  archiveHabit,
  createHabit,
  getDay,
  listHabits,
  restoreHabit,
  tickHabit,
  untickHabit,
  type DayView,
} from "@/lib/api"
import { useDaySelection } from "@/lib/day-selection"
import { formatSchedule, repeatSummary, streakLabel, weekdayOptions } from "@/lib/habit"

export const Route = createFileRoute("/app/habit/")({
  component: HabitPage,
})

function stripClause(value: string): string {
  return value.trim().replace(/[.,;:]+$/u, "")
}

function intentionSentence(action: string, context: string, purpose: string): string {
  const habit = stripClause(action)
  const whenWhere = stripClause(context)
  const why = stripClause(purpose)

  if (!habit) {
    return ""
  }

  if (whenWhere && why) {
    return `I will ${habit}, ${whenWhere}, so I can ${why}.`
  }

  if (whenWhere) {
    return `I will ${habit}, ${whenWhere}.`
  }

  if (why) {
    return `I will ${habit}, so I can ${why}.`
  }

  return `I will ${habit}.`
}

function InlineField({
  value,
  onChange,
  placeholder,
  label,
  maxLength,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  maxLength: number
}) {
  const mirrorRef = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const mirror = mirrorRef.current

    if (!mirror) {
      return
    }

    const update = () => {
      setWidth(Math.ceil(mirror.getBoundingClientRect().width))
    }

    update()
    let active = true
    document.fonts?.ready.then(() => {
      if (active) {
        update()
      }
    })

    return () => {
      active = false
    }
  }, [value, placeholder])

  return (
    <>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        maxLength={maxLength}
        style={{ width: `${width}px` }}
        className="inline-block max-w-full touch-manipulation rounded-none border-x-0 border-t-0 border-b border-dashed border-muted-foreground/40 bg-transparent p-0 align-baseline text-4xl leading-[4rem] font-bold text-foreground caret-primary outline-none placeholder:text-muted-foreground/60 focus:border-solid focus:border-primary focus:bg-primary/5"
      />
      <span
        ref={mirrorRef}
        aria-hidden="true"
        className="pointer-events-none invisible fixed top-0 -left-[9999px] whitespace-pre text-4xl leading-[4rem] font-bold"
      >
        {value || placeholder}
      </span>
    </>
  )
}

function HabitPage() {
  const { date } = useDaySelection()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [action, setAction] = useState("")
  const [context, setContext] = useState("")
  const [purpose, setPurpose] = useState("")
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7])
  const [formError, setFormError] = useState<string | null>(null)
  const [archiveError, setArchiveError] = useState<string | null>(null)
  const sentence = intentionSentence(action, context, purpose)

  const habitsQuery = useQuery({ queryKey: ["habits"], queryFn: listHabits })
  const dayQuery = useQuery({
    queryKey: ["day", date],
    queryFn: () => getDay(date ?? undefined),
  })

  const createMutation = useMutation({
    mutationFn: createHabit,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
        queryClient.invalidateQueries({ queryKey: ["day"] }),
      ])
      setOpen(false)
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Habit could not be added.")
    },
  })

  const tickMutation = useMutation({
    mutationFn: ({
      id,
      day,
      currentlyTicked,
    }: {
      id: string
      day: string
      currentlyTicked: boolean
    }) => (currentlyTicked ? untickHabit(id, day) : tickHabit(id, day)),
    onSuccess: (result, variables) => {
      queryClient.setQueryData<DayView>(["day", date], (current) => {
        if (!current) {
          return current
        }

        return {
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === variables.id
              ? { ...habit, ticked: result.ticked, missed: false, streak: result.streak }
              : habit
          ),
        }
      })
      queryClient.invalidateQueries({ queryKey: ["habits"] })
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["day", date] })
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveHabit(id),
    onSuccess: (_result, id) => {
      setArchiveError(null)
      queryClient.invalidateQueries({ queryKey: ["habits"] })
      queryClient.invalidateQueries({ queryKey: ["day"] })
      queryClient.invalidateQueries({ queryKey: ["habit", id] })
    },
    onError: (error) => {
      setArchiveError(error instanceof Error ? error.message : "Habit could not be archived.")
    },
  })

  const restoreMutation = useMutation({
    mutationFn: (id: string) => restoreHabit(id),
    onSuccess: (_result, id) => {
      setArchiveError(null)
      queryClient.invalidateQueries({ queryKey: ["habits"] })
      queryClient.invalidateQueries({ queryKey: ["day"] })
      queryClient.invalidateQueries({ queryKey: ["habit", id] })
    },
    onError: (error) => {
      setArchiveError(error instanceof Error ? error.message : "Habit could not be restored.")
    },
  })

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)

    if (nextOpen) {
      setAction("")
      setContext("")
      setPurpose("")
      setDays([1, 2, 3, 4, 5, 6, 7])
      setFormError(null)
    }
  }

  function toggleDay(value: number) {
    setDays((current) =>
      current.includes(value) ? current.filter((day) => day !== value) : [...current, value]
    )
  }

  function submit(event: FormEvent) {
    event.preventDefault()

    if (!action.trim()) {
      setFormError("Start with what you will do.")
      return
    }

    if (days.length === 0) {
      setFormError("Pick at least one day.")
      return
    }

    if (sentence.length > 200) {
      setFormError("Keep the whole sentence under 200 characters.")
      return
    }

    setFormError(null)
    createMutation.mutate({ name: sentence, weekdays: [...days].sort((a, b) => a - b) })
  }

  const allHabits = habitsQuery.data ?? []
  const habits = allHabits.filter((habit) => !habit.archived)
  const archivedHabits = allHabits.filter((habit) => habit.archived)
  const day = dayQuery.data
  const occurrences = new Map(day?.habits.map((habit) => [habit.id, habit]) ?? [])
  const loading = habitsQuery.isPending || dayQuery.isPending
  const failed = habitsQuery.isError || dayQuery.isError
  const empty = !loading && !failed && allHabits.length === 0

  return (
    <>
      <main className={cn("flex flex-1 flex-col p-4", !empty && "gap-4")}>
        {empty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <h1 className="font-heading text-2xl font-semibold">Create Your First Habits</h1>
            <p className="text-sm text-muted-foreground">Here you will track your habits</p>
            <Button
              type="button"
              size="lg"
              className="mt-4 h-12 gap-2 px-5 text-base"
              onClick={() => handleOpenChange(true)}
            >
              Create New Habit
              <Plus aria-hidden="true" className="size-5" />
            </Button>
          </div>
        ) : (
          <>
            <header className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h1 className="font-heading text-2xl font-semibold">Habit</h1>
                <p className="text-sm text-muted-foreground">Small things, done often.</p>
              </div>
              <Button
                type="button"
                size="lg"
                aria-label="New habit"
                onClick={() => handleOpenChange(true)}
                className="h-11 shrink-0 rounded-full px-4"
              >
                <Plus aria-hidden="true" className="size-4" />
                New habit
              </Button>
            </header>

            {loading ? (
              <div className="flex flex-col gap-3" aria-busy="true">
                <div className="h-[4.5rem] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
                <div className="h-[4.5rem] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
                <p className="sr-only">Loading habits</p>
              </div>
            ) : failed ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground" role="alert">
                  We could not load your habits. Check your connection and try again.
                </p>
                <Button
                  variant="outline"
                  className="self-start"
                  onClick={() => {
                    habitsQuery.refetch()
                    dayQuery.refetch()
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <>
                {archiveError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {archiveError}
                  </p>
                ) : null}
                {habits.length === 0 ? (
                <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
                  No active habits.
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {habits.map((habit) => {
                    const occurrence = occurrences.get(habit.id)
                    const ticked = occurrence?.ticked ?? false
                    const missed = occurrence?.missed ?? false
                    const canTick = Boolean(occurrence && day?.isToday)
                    const pending = tickMutation.isPending && tickMutation.variables?.id === habit.id
                    const archivePending = habit.archivedFrom !== null
                    const undoing =
                      restoreMutation.isPending && restoreMutation.variables === habit.id

                    return (
                      <li
                        key={habit.id}
                        className="relative flex items-center gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10"
                      >
                        <Link
                          to="/app/habit/$habitId"
                          params={{ habitId: habit.id }}
                          aria-label={`Open ${habit.name}`}
                          className="absolute inset-0 rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            occurrence
                              ? ticked
                                ? `Undo ${habit.name}`
                                : `Check off ${habit.name}`
                              : `${habit.name} is not scheduled`
                          }
                          aria-pressed={ticked}
                          disabled={!canTick || pending}
                          onClick={() =>
                            day &&
                            tickMutation.mutate({
                              id: habit.id,
                              day: day.date,
                              currentlyTicked: ticked,
                            })
                          }
                          className={cn(
                            "relative z-10 flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-full border-2 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] select-none active:scale-90 disabled:opacity-60 motion-reduce:transition-none",
                            ticked
                              ? "border-primary bg-primary text-primary-foreground"
                              : missed
                                ? "border-destructive/40 bg-destructive/5 text-destructive"
                                : occurrence
                                  ? "border-primary/50 bg-background text-primary"
                                  : "border-dashed border-muted-foreground/30 bg-transparent text-transparent"
                          )}
                        >
                          {ticked ? (
                            <Check aria-hidden="true" className="size-6" />
                          ) : missed ? (
                            <X aria-hidden="true" className="size-5" />
                          ) : occurrence ? (
                            <Check aria-hidden="true" className="size-6 opacity-25" />
                          ) : null}
                        </button>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <p className="text-base leading-snug font-medium break-words">
                            {habit.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {formatSchedule(habit.weekdays)} ·{" "}
                            {streakLabel(occurrence?.streak ?? habit.streak)}
                            {archivePending ? " · Archives tomorrow" : ""}
                          </p>
                        </div>
                        {archivePending ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="relative z-10 h-8 shrink-0 px-2.5"
                            disabled={undoing}
                            onClick={() => restoreMutation.mutate(habit.id)}
                          >
                            {undoing ? "..." : "Undo"}
                          </Button>
                        ) : null}
                        <ChevronRight
                          aria-hidden="true"
                          className="relative z-10 size-5 shrink-0 text-muted-foreground"
                        />
                      </li>
                    )
                  })}
                </ul>
              )}
              {archivedHabits.length > 0 ? (
                <section className="flex flex-col gap-2" aria-labelledby="archived-heading">
                  <h2 id="archived-heading" className="text-sm font-semibold">
                    Archived
                  </h2>
                  <ul className="flex flex-col gap-3">
                    {archivedHabits.map((habit) => {
                      const restoresPending = habit.restoresFrom !== null
                      const restoring =
                        restoreMutation.isPending && restoreMutation.variables === habit.id
                      const undoing =
                        archiveMutation.isPending && archiveMutation.variables === habit.id

                      return (
                        <li
                          key={habit.id}
                          className="relative flex items-center gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10"
                        >
                          <Link
                            to="/app/habit/$habitId"
                            params={{ habitId: habit.id }}
                            aria-label={`Open ${habit.name}`}
                            className="absolute inset-0 rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          />
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <p className="text-base leading-snug font-medium break-words">
                              {habit.name}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {formatSchedule(habit.weekdays)} · {streakLabel(habit.streak)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {restoresPending ? "Restores tomorrow" : "Archived"}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="relative z-10 h-9 shrink-0"
                            disabled={restoring || undoing}
                            onClick={() =>
                              restoresPending
                                ? archiveMutation.mutate(habit.id)
                                : restoreMutation.mutate(habit.id)
                            }
                          >
                            {restoring || undoing
                              ? "Saving..."
                              : restoresPending
                                ? "Undo"
                                : "Restore"}
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
                ) : null}
              </>
            )}
          </>
        )}
      </main>

      <Dialog.Root open={open} onOpenChange={handleOpenChange}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 ease-[var(--ease-out)] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
          <Dialog.Viewport className="fixed inset-0 z-50 mx-auto flex max-w-screen-sm p-4">
            <Dialog.Popup className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl bg-background p-4 text-foreground shadow-xl outline-none transition-[scale,opacity] duration-200 ease-[var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
              <Dialog.Close
                aria-label="Close"
                className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-transform duration-150 ease-[var(--ease-out)] hover:bg-muted active:scale-95 motion-reduce:transition-none"
              >
                <X aria-hidden="true" className="size-5" />
              </Dialog.Close>
              <Dialog.Title className="pr-10 font-heading text-xl font-semibold">
                New habit
              </Dialog.Title>
              <Dialog.Description className="mt-1 pr-10 text-base text-muted-foreground">
                Fill the blanks. Only what you will do is required.
              </Dialog.Description>
              <form className="mt-5 flex min-h-0 flex-1 flex-col" onSubmit={submit}>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
                  <p className="text-4xl leading-[4rem] font-bold text-muted-foreground">
                    I will{" "}
                    <InlineField
                      value={action}
                      onChange={setAction}
                      placeholder="read 10 pages"
                      label="I will"
                      maxLength={120}
                    />
                    ,{" "}
                    <InlineField
                      value={context}
                      onChange={setContext}
                      placeholder="after dinner, at my desk"
                      label="When or where"
                      maxLength={60}
                    />
                    , so I can{" "}
                    <InlineField
                      value={purpose}
                      onChange={setPurpose}
                      placeholder="think more clearly"
                      label="So I can"
                      maxLength={60}
                    />
                    .
                  </p>
                  {sentence.length > 200 ? (
                    <p role="alert" className="text-sm text-destructive">
                      Too long by {sentence.length - 200} characters.
                    </p>
                  ) : null}
                </div>
                <div className="mt-4 flex shrink-0 flex-col gap-4 border-t border-border pt-4">
                  <fieldset className="flex flex-col gap-2">
                    <legend className="sr-only">Repeat on</legend>
                    <div className="flex flex-wrap gap-2">
                      {weekdayOptions.map((option) => {
                        const selected = days.includes(option.value)

                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-label={option.name}
                            title={option.name}
                            aria-pressed={selected}
                            onClick={() => toggleDay(option.value)}
                            className={cn(
                              "flex size-10 shrink-0 touch-manipulation items-center justify-center rounded-full text-base font-medium transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] select-none active:scale-95 motion-reduce:transition-none",
                              selected
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-secondary-foreground hover:bg-muted"
                            )}
                          >
                            {option.letter}
                          </button>
                        )
                      })}
                    </div>
                    <p className="text-sm text-muted-foreground">{repeatSummary(days)}</p>
                  </fieldset>
                  {formError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {formError}
                    </p>
                  ) : null}
                  <Button
                    type="submit"
                    size="lg"
                    className="h-12 w-full text-base"
                    disabled={
                      createMutation.isPending ||
                      !action.trim() ||
                      days.length === 0 ||
                      sentence.length > 200
                    }
                  >
                    {createMutation.isPending ? "Adding..." : "Add habit"}
                  </Button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
