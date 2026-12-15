import { Dialog } from "@base-ui/react/dialog"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { Check, ChevronLeft, Pencil, Trash2, X } from "lucide-react"
import { useState, type FormEvent } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  archiveHabit,
  deleteHabit,
  getDay,
  getHabitDetail,
  restoreHabit,
  tickHabit,
  untickHabit,
  updateHabit,
  type DayView,
  type HabitHistoryDay,
  type HabitPatch,
} from "@/lib/api"
import { useDaySelection } from "@/lib/day-selection"
import { formatSchedule, repeatSummary, weekdayOptions } from "@/lib/habit"

export const Route = createFileRoute("/app/habit/$habitId")({
  component: HabitDetailPage,
})

const weekdayHeaders = ["M", "T", "W", "T", "F", "S", "S"]
const longDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

function parseDay(value: string): Date {
  const [year, month, day] = value.split("-").map(Number)

  return new Date(year, month - 1, day)
}

function historyLabel(day: HabitHistoryDay): string {
  const date = longDate.format(parseDay(day.date))

  if (day.ticked) {
    return `${date}: done`
  }

  if (day.missed) {
    return `${date}: missed`
  }

  return day.scheduled ? `${date}: scheduled` : `${date}: not scheduled`
}

function HabitDetailPage() {
  const { habitId } = Route.useParams()
  const { date } = useDaySelection()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [editOpen, setEditOpen] = useState(false)
  const [draftName, setDraftName] = useState("")
  const [draftDays, setDraftDays] = useState<number[]>([])
  const [editError, setEditError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [archiveError, setArchiveError] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ["habit", habitId],
    queryFn: () => getHabitDetail(habitId),
  })
  const dayQuery = useQuery({
    queryKey: ["day", date],
    queryFn: () => getDay(date ?? undefined),
  })

  const tickMutation = useMutation({
    mutationFn: ({ day, currentlyTicked }: { day: string; currentlyTicked: boolean }) =>
      currentlyTicked ? untickHabit(habitId, day) : tickHabit(habitId, day),
    onSuccess: (result) => {
      queryClient.setQueryData<DayView>(["day", date], (current) => {
        if (!current) {
          return current
        }

        return {
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === habitId
              ? { ...habit, ticked: result.ticked, missed: false, streak: result.streak }
              : habit
          ),
        }
      })
      queryClient.invalidateQueries({ queryKey: ["habit", habitId] })
      queryClient.invalidateQueries({ queryKey: ["habits"] })
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["day", date] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: (patch: HabitPatch) => updateHabit(habitId, patch),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habit", habitId] }),
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
        queryClient.invalidateQueries({ queryKey: ["day"] }),
      ])
      setEditOpen(false)
    },
    onError: (error) => {
      setEditError(error instanceof Error ? error.message : "Habit could not be saved.")
    },
  })

  const archiveMutation = useMutation({
    mutationFn: () => archiveHabit(habitId),
    onSuccess: async () => {
      setArchiveError(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habit", habitId] }),
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
        queryClient.invalidateQueries({ queryKey: ["day"] }),
      ])
    },
    onError: (error) => {
      setArchiveError(error instanceof Error ? error.message : "Habit could not be archived.")
    },
  })

  const restoreMutation = useMutation({
    mutationFn: () => restoreHabit(habitId),
    onSuccess: async () => {
      setArchiveError(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habit", habitId] }),
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
        queryClient.invalidateQueries({ queryKey: ["day"] }),
      ])
    },
    onError: (error) => {
      setArchiveError(error instanceof Error ? error.message : "Habit could not be restored.")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteHabit(habitId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["habit", habitId] })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
        queryClient.invalidateQueries({ queryKey: ["day"] }),
      ])
      navigate({ to: "/app/habit" })
    },
    onError: (error) => {
      setDeleteError(error instanceof Error ? error.message : "Habit could not be deleted.")
    },
  })

  if (detailQuery.isPending) {
    return (
      <main className="flex flex-col gap-4 p-4" aria-busy="true">
        <div className="h-5 w-20 animate-pulse rounded-lg bg-secondary motion-reduce:animate-none" />
        <div className="h-20 animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
        <div className="h-32 animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
        <p className="sr-only">Loading habit</p>
      </main>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="flex flex-col gap-4 p-4">
        <Link
          to="/app/habit"
          className="inline-flex w-fit items-center gap-1 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Habits
        </Link>
        <h1 className="font-heading text-xl font-semibold">Habit not found</h1>
        <p className="text-sm text-muted-foreground" role="alert">
          This habit cannot be opened. It may have been deleted.
        </p>
        <Button variant="outline" className="self-start" onClick={() => detailQuery.refetch()}>
          Try again
        </Button>
      </main>
    )
  }

  const { habit, days, today } = detailQuery.data
  const day = dayQuery.data
  const occurrence = day?.habits.find((item) => item.id === habitId)
  const ticked = occurrence?.ticked ?? false
  const canTick = Boolean(occurrence && day?.isToday)
  const scheduledDays = days.filter((item) => item.scheduled)
  const doneDays = days.filter((item) => item.ticked)
  const rate =
    scheduledDays.length > 0 ? Math.round((doneDays.length / scheduledDays.length) * 100) : 0
  const leadingBlanks = days[0] ? (parseDay(days[0].date).getDay() + 6) % 7 : 0
  const daysChanged =
    [...draftDays].sort((a, b) => a - b).join() !== [...habit.weekdays].sort((a, b) => a - b).join()

  function openEdit() {
    setDraftName(habit.name)
    setDraftDays(habit.weekdays)
    setEditError(null)
    setEditOpen(true)
  }

  function toggleDraftDay(value: number) {
    setDraftDays((current) =>
      current.includes(value) ? current.filter((day) => day !== value) : [...current, value]
    )
  }

  function saveEdit(event: FormEvent) {
    event.preventDefault()

    const name = draftName.trim()

    if (!name) {
      setEditError("Give the habit a name.")
      return
    }

    if (draftDays.length === 0) {
      setEditError("Pick at least one day.")
      return
    }

    const sortedDays = [...draftDays].sort((a, b) => a - b)
    const currentDays = [...habit.weekdays].sort((a, b) => a - b)
    const patch: HabitPatch = {}

    if (name !== habit.name) {
      patch.name = name
    }

    if (sortedDays.join() !== currentDays.join()) {
      patch.weekdays = sortedDays
    }

    if (patch.name === undefined && patch.weekdays === undefined) {
      setEditOpen(false)
      return
    }

    setEditError(null)
    updateMutation.mutate(patch)
  }

  let checkLabel = "Loading..."

  if (day) {
    if (!occurrence) {
      checkLabel = day.isToday ? "Not scheduled today" : "Not scheduled"
    } else if (!day.isToday) {
      checkLabel = ticked ? "Checked in" : "Missed"
    } else {
      checkLabel = ticked ? "Checked in today" : "Check in today"
    }
  }

  return (
    <>
      <main className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/app/habit"
            className="inline-flex w-fit items-center gap-1 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
            Habits
          </Link>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 px-3"
              onClick={openEdit}
            >
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-9 gap-1.5 px-3"
              onClick={() => {
                setDeleteError(null)
                setDeleteOpen(true)
              }}
            >
              <Trash2 aria-hidden="true" className="size-4" />
              Delete
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl leading-snug font-semibold break-words">
              {habit.name}
            </h1>
            {habit.archived ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                Archived
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">{formatSchedule(habit.weekdays)}</p>
          <div className="flex flex-wrap items-center gap-2">
            {habit.archived ? (
              habit.restoresFrom ? (
                <>
                  <span className="text-sm text-muted-foreground">Restores tomorrow</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    disabled={archiveMutation.isPending}
                    onClick={() => archiveMutation.mutate()}
                  >
                    {archiveMutation.isPending ? "Saving..." : "Undo restore"}
                  </Button>
                </>
              ) : (
                <>
                  <span className="text-sm text-muted-foreground">Archived habit</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    disabled={restoreMutation.isPending}
                    onClick={() => restoreMutation.mutate()}
                  >
                    {restoreMutation.isPending ? "Saving..." : "Restore habit"}
                  </Button>
                </>
              )
            ) : habit.archivedFrom ? (
              <>
                <span className="text-sm text-muted-foreground">Archives tomorrow</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  disabled={restoreMutation.isPending}
                  onClick={() => restoreMutation.mutate()}
                >
                  {restoreMutation.isPending ? "Saving..." : "Undo archive"}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                disabled={archiveMutation.isPending}
                onClick={() => archiveMutation.mutate()}
              >
                {archiveMutation.isPending ? "Saving..." : "Archive habit"}
              </Button>
            )}
          </div>
          {archiveError ? (
            <p role="alert" className="text-sm text-destructive">
              {archiveError}
            </p>
          ) : null}
        </div>

        <section
          aria-labelledby="checkin-heading"
          className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
        >
          <div className="flex flex-col gap-0.5">
            <h2
              id="checkin-heading"
              className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              Check-in
            </h2>
            <p className="text-base font-medium">
              {day ? (day.isToday ? "Today" : longDate.format(parseDay(day.date))) : "Today"}
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            variant={ticked && day?.isToday ? "outline" : "default"}
            className="h-14 w-full gap-2 rounded-xl text-base"
            disabled={!canTick || tickMutation.isPending}
            aria-pressed={ticked}
            aria-label={ticked ? "Undo today's check-in" : `Check in ${habit.name} today`}
            onClick={() => day && tickMutation.mutate({ day: day.date, currentlyTicked: ticked })}
          >
            <Check aria-hidden="true" className="size-5" />
            {tickMutation.isPending ? "Saving..." : checkLabel}
          </Button>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Streak
            </span>
            <span className="text-2xl font-semibold tabular-nums">{habit.streak}</span>
            <span className="text-xs text-muted-foreground">
              {habit.streak === 1 ? "day" : "days"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Last 30 days
            </span>
            <span className="text-2xl font-semibold tabular-nums">{rate}%</span>
            <span className="text-xs text-muted-foreground">
              {doneDays.length}/{scheduledDays.length} check-ins
            </span>
          </div>
        </div>

        <section
          aria-labelledby="history-heading"
          className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="history-heading" className="text-sm font-semibold">
              Last 30 days
            </h2>
            <span className="text-xs text-muted-foreground">{doneDays.length} done</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {weekdayHeaders.map((weekday, index) => (
              <span
                key={index}
                className="text-center text-[0.65rem] font-medium text-muted-foreground"
              >
                {weekday}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: leadingBlanks }, (_, index) => (
              <span key={`blank-${index}`} aria-hidden="true" />
            ))}
            {days.map((item) => (
              <span
                key={item.date}
                role="img"
                aria-label={historyLabel(item)}
                title={historyLabel(item)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                  item.ticked
                    ? "bg-primary text-primary-foreground"
                    : item.missed
                      ? "bg-destructive/10 text-destructive"
                      : item.scheduled
                        ? "border border-primary/40 text-foreground"
                        : "text-muted-foreground/40",
                  item.date === today && !item.ticked && "ring-2 ring-primary/30"
                )}
              >
                {parseDay(item.date).getDate()}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary" />
              Done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-destructive/50" />
              Missed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border border-primary/50" />
              Scheduled
            </span>
          </div>
        </section>
      </main>

      <Dialog.Root
        open={editOpen}
        onOpenChange={(nextOpen) => {
          setEditOpen(nextOpen)

          if (!nextOpen) {
            setEditError(null)
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 ease-[var(--ease-out)] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
          <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Dialog.Popup className="relative w-full max-w-md rounded-2xl bg-background p-4 text-foreground shadow-xl outline-none transition-[scale,opacity] duration-200 ease-[var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
              <Dialog.Close
                aria-label="Close"
                className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-transform duration-150 ease-[var(--ease-out)] hover:bg-muted active:scale-95 motion-reduce:transition-none"
              >
                <X aria-hidden="true" className="size-5" />
              </Dialog.Close>
              <Dialog.Title className="pr-10 font-heading text-xl font-semibold">
                Edit habit
              </Dialog.Title>
              <Dialog.Description className="mt-1 pr-10 text-sm text-muted-foreground">
                Update the statement or the days it repeats.
              </Dialog.Description>
              <form className="mt-4 flex flex-col gap-4" onSubmit={saveEdit}>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Habit</span>
                  <textarea
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    rows={3}
                    maxLength={200}
                    className="min-h-24 w-full resize-none rounded-xl border border-input bg-background p-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                </label>
                <fieldset className="flex flex-col gap-2">
                  <legend className="sr-only">Repeat on</legend>
                  <div className="flex flex-wrap gap-2">
                    {weekdayOptions.map((option) => {
                      const selected = draftDays.includes(option.value)

                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-label={option.name}
                          title={option.name}
                          aria-pressed={selected}
                          onClick={() => toggleDraftDay(option.value)}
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
                  <p className="text-sm text-muted-foreground">
                    {repeatSummary(draftDays)}
                    {daysChanged ? " · Day changes start tomorrow" : ""}
                  </p>
                </fieldset>
                {editError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {editError}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1"
                    onClick={() => setEditOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-11 flex-1"
                    disabled={
                      updateMutation.isPending || !draftName.trim() || draftDays.length === 0
                    }
                  >
                    {updateMutation.isPending ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root
        open={deleteOpen}
        onOpenChange={(nextOpen) => {
          setDeleteOpen(nextOpen)

          if (!nextOpen) {
            setDeleteError(null)
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 ease-[var(--ease-out)] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
          <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Dialog.Popup className="relative w-full max-w-md rounded-2xl bg-background p-4 text-foreground shadow-xl outline-none transition-[scale,opacity] duration-200 ease-[var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
              <Dialog.Title className="font-heading text-xl font-semibold">
                Delete habit?
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-base text-muted-foreground">
                This removes “{habit.name}” and all of its check-in history. This can't be undone.
              </Dialog.Description>
              {deleteError ? (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {deleteError}
                </p>
              ) : null}
              <div className="mt-5 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1"
                  onClick={() => setDeleteOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11 flex-1"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}
                >
                  {deleteMutation.isPending ? "Deleting..." : "Delete habit"}
                </Button>
              </div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
