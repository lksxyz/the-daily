import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { Check, ChevronRight, Plus, X } from "lucide-react"
import { useLayoutEffect, useRef, useState, type FormEvent } from "react"
import { cn } from "cn"

import { entityTone, MetaSeparator, PageHeader } from "@/components/app-ui"
import { Alert, AlertDescription } from "@/components/reui/alert"
import { Frame, FramePanel } from "@/components/reui/frame"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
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

export const Route = createFileRoute("/app-v2/habit/")({
  component: HabitPage,
})

function stripClause(value: string): string {
  return value.trim().replace(/[.,;:]+$/u, "")
}

function intentionSentence(action: string, context: string, purpose: string): string {
  const habit = stripClause(action)
  const whenWhere = stripClause(context)
  const why = stripClause(purpose)

  if (!habit) return ""
  if (whenWhere && why) return `I will ${habit}, ${whenWhere}, so I can ${why}.`
  if (whenWhere) return `I will ${habit}, ${whenWhere}.`
  if (why) return `I will ${habit}, so I can ${why}.`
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
    if (!mirror) return

    const update = () => setWidth(Math.ceil(mirror.getBoundingClientRect().width))
    update()
    let active = true
    document.fonts?.ready.then(() => {
      if (active) update()
    })
    return () => {
      active = false
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- placeholder changes the mirror text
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
        className="inline-block max-w-full touch-manipulation rounded-none border-x-0 border-t-0 border-b border-dashed border-muted-foreground/40 bg-transparent p-0 align-baseline text-2xl leading-10 font-semibold text-foreground caret-primary outline-none placeholder:text-muted-foreground/60 focus:border-solid focus:border-primary focus:bg-primary/5 sm:text-3xl"
      />
      <span
        ref={mirrorRef}
        aria-hidden="true"
        className="pointer-events-none invisible fixed top-0 -left-[9999px] whitespace-pre text-2xl leading-10 font-semibold sm:text-3xl"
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
  const dayQuery = useQuery({ queryKey: ["day", date], queryFn: () => getDay(date ?? undefined) })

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
    if (!action.trim()) return setFormError("Start with what you will do.")
    if (days.length === 0) return setFormError("Pick at least one day.")
    if (sentence.length > 200) return setFormError("Keep the whole sentence under 200 characters.")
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
      <main className="flex flex-1 flex-col gap-3 p-3">
        <PageHeader
          title="Habits"
          description="Small things, done often."
          icon={Check}
          iconClassName={entityTone.habit.icon}
          actions={
            <Button
              type="button"
              size="sm"
              aria-label="New habit"
              onClick={() => handleOpenChange(true)}
            >
              <Plus aria-hidden="true" />
              New habit
            </Button>
          }
        />

        {loading ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Frame spacing="default" stacked>
              <FramePanel className="flex flex-col gap-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </FramePanel>
              <FramePanel className="flex flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </FramePanel>
            </Frame>
            <p className="sr-only">Loading habits</p>
          </div>
        ) : failed ? (
          <div className="flex flex-col gap-3">
            <Alert variant="destructive">
              <AlertDescription>
                We could not load your habits. Check your connection and try again.
              </AlertDescription>
            </Alert>
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => {
                habitsQuery.refetch()
                dayQuery.refetch()
              }}
            >
              Try again
            </Button>
          </div>
        ) : empty ? (
          <Frame spacing="default">
            <FramePanel>
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Check />
                  </EmptyMedia>
                  <EmptyTitle>Create your first habit</EmptyTitle>
                  <EmptyDescription>Start with one small thing you can repeat.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button type="button" size="sm" onClick={() => handleOpenChange(true)}>
                    <Plus aria-hidden="true" />
                    New habit
                  </Button>
                </EmptyContent>
              </Empty>
            </FramePanel>
          </Frame>
        ) : (
          <>
            {archiveError ? (
              <Alert variant="destructive">
                <AlertDescription>{archiveError}</AlertDescription>
              </Alert>
            ) : null}

            {habits.length === 0 ? (
              <Frame spacing="default">
                <FramePanel>
                  <p className="text-sm text-muted-foreground">No active habits.</p>
                </FramePanel>
              </Frame>
            ) : (
              <Frame spacing="default" stacked>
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
                    <FramePanel key={habit.id}>
                      <div className="flex items-center gap-3">
                        <Link
                          to="/app-v2/habit/$habitId"
                          params={{ habitId: habit.id }}
                          aria-label={`Open ${habit.name}`}
                          className="absolute inset-0 z-0 transition-colors hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        />
                        <Button
                          type="button"
                          size="icon-lg"
                          variant={ticked ? "default" : missed ? "destructive" : "outline"}
                          className={cn(
                            "relative z-10",
                            ticked
                              ? entityTone.habit.solid
                              : missed
                                ? undefined
                                : entityTone.habit.icon,
                            !occurrence && "border-dashed text-muted-foreground"
                          )}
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
                        >
                          {ticked ? (
                            <Check aria-hidden="true" />
                          ) : missed ? (
                            <X aria-hidden="true" />
                          ) : (
                            <Check aria-hidden="true" className="opacity-30" />
                          )}
                        </Button>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="text-sm leading-snug font-medium break-words">
                            {habit.name}
                          </p>
                          <p className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{formatSchedule(habit.weekdays)}</span>
                            <MetaSeparator />
                            <span>{streakLabel(occurrence?.streak ?? habit.streak)}</span>
                            {archivePending ? (
                              <>
                                <MetaSeparator />
                                <span>Archives tomorrow</span>
                              </>
                            ) : null}
                          </p>
                        </div>
                        {archivePending ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="relative z-10 shrink-0"
                            disabled={undoing}
                            onClick={() => restoreMutation.mutate(habit.id)}
                          >
                            {undoing ? "..." : "Undo"}
                          </Button>
                        ) : null}
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </div>
                    </FramePanel>
                  )
                })}
              </Frame>
            )}

            {archivedHabits.length > 0 ? (
              <section className="flex flex-col gap-2" aria-labelledby="archived-heading">
                <h2 id="archived-heading" className="text-sm font-semibold">
                  Archived
                </h2>
                <Frame spacing="default" stacked>
                  {archivedHabits.map((habit) => {
                    const restoresPending = habit.restoresFrom !== null
                    const restoring =
                      restoreMutation.isPending && restoreMutation.variables === habit.id
                    const undoing =
                      archiveMutation.isPending && archiveMutation.variables === habit.id

                    return (
                      <FramePanel key={habit.id}>
                        <div className="flex items-center gap-3">
                          <Link
                            to="/app-v2/habit/$habitId"
                            params={{ habitId: habit.id }}
                            aria-label={`Open ${habit.name}`}
                            className="absolute inset-0 z-0 transition-colors hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          />
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <p className="text-sm leading-snug font-medium break-words">
                              {habit.name}
                            </p>
                            <p className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <span>{formatSchedule(habit.weekdays)}</span>
                              <MetaSeparator />
                              <span>{streakLabel(habit.streak)}</span>
                              <MetaSeparator />
                              <span>{restoresPending ? "Restores tomorrow" : "Archived"}</span>
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="relative z-10 shrink-0"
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
                        </div>
                      </FramePanel>
                    )
                  })}
                </Frame>
              </section>
            ) : null}
          </>
        )}
      </main>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="flex max-h-[calc(100svh-2rem)] flex-col overflow-hidden sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New habit</DialogTitle>
            <DialogDescription>
              Fill the blanks. Only what you will do is required.
            </DialogDescription>
          </DialogHeader>

          <form
            id="new-habit-form"
            className="flex min-h-0 flex-1 flex-col gap-4"
            onSubmit={submit}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
              <p className="text-2xl leading-10 font-semibold tracking-tight text-muted-foreground sm:text-3xl">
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
                  placeholder="after dinner"
                  label="When or where"
                  maxLength={60}
                />
                , so I can{" "}
                <InlineField
                  value={purpose}
                  onChange={setPurpose}
                  placeholder="think clearly"
                  label="So I can"
                  maxLength={60}
                />
                .
              </p>
              {sentence.length > 200 ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    Too long by {sentence.length - 200} characters.
                  </AlertDescription>
                </Alert>
              ) : null}

              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Repeat on</legend>
                <div className="flex flex-wrap gap-2">
                  {weekdayOptions.map((option) => {
                    const selected = days.includes(option.value)
                    return (
                      <Button
                        key={option.value}
                        type="button"
                        size="icon"
                        variant={selected ? "default" : "secondary"}
                        aria-label={option.name}
                        title={option.name}
                        aria-pressed={selected}
                        onClick={() => toggleDay(option.value)}
                      >
                        {option.letter}
                      </Button>
                    )
                  })}
                </div>
                <p className="text-sm text-muted-foreground">{repeatSummary(days)}</p>
              </fieldset>

              {formError ? (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="new-habit-form"
                disabled={
                  createMutation.isPending ||
                  !action.trim() ||
                  days.length === 0 ||
                  sentence.length > 200
                }
              >
                {createMutation.isPending ? "Adding..." : "Add habit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
