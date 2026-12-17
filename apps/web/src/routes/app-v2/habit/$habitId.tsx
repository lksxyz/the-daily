import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { Check, ChevronLeft, Pencil, Repeat2, Trash2, X } from "lucide-react"
import { useState, type FormEvent } from "react"
import { cn } from "cn"

import { entityTone, MetaSeparator } from "@/components/app-ui"
import { Alert, AlertDescription } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { Frame, FramePanel } from "@/components/reui/frame"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { Textarea } from "@/components/ui/textarea"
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

export const Route = createFileRoute("/app-v2/habit/$habitId")({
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
  if (day.ticked) return `${date}: done`
  if (day.missed) return `${date}: missed`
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
  const dayQuery = useQuery({ queryKey: ["day", date], queryFn: () => getDay(date ?? undefined) })

  const tickMutation = useMutation({
    mutationFn: ({ day, currentlyTicked }: { day: string; currentlyTicked: boolean }) =>
      currentlyTicked ? untickHabit(habitId, day) : tickHabit(habitId, day),
    onSuccess: (result) => {
      queryClient.setQueryData<DayView>(["day", date], (current) => {
        if (!current) return current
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
      navigate({ to: "/app-v2/habit" })
    },
    onError: (error) => {
      setDeleteError(error instanceof Error ? error.message : "Habit could not be deleted.")
    },
  })

  if (detailQuery.isPending) {
    return (
      <main className="flex flex-1 flex-col gap-3 p-3" aria-busy="true">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-7 w-28" />
        </div>
        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-2">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </FramePanel>
        </Frame>
        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full" />
          </FramePanel>
        </Frame>
        <p className="sr-only">Loading habit</p>
      </main>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="flex flex-1 flex-col gap-3 p-3">
        <Link
          to="/app-v2/habit"
          className="inline-flex w-fit items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Habits
        </Link>
        <Frame spacing="default">
          <FramePanel>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <X />
                </EmptyMedia>
                <EmptyTitle>Habit not found</EmptyTitle>
                <EmptyDescription>
                  This habit cannot be opened. It may have been deleted.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => detailQuery.refetch()}
                >
                  Try again
                </Button>
              </EmptyContent>
            </Empty>
          </FramePanel>
        </Frame>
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
      current.includes(value) ? current.filter((weekday) => weekday !== value) : [...current, value]
    )
  }

  function saveEdit(event: FormEvent) {
    event.preventDefault()
    const name = draftName.trim()
    if (!name) return setEditError("Give the habit a name.")
    if (draftDays.length === 0) return setEditError("Pick at least one day.")

    const sortedDays = [...draftDays].sort((a, b) => a - b)
    const currentDays = [...habit.weekdays].sort((a, b) => a - b)
    const patch: HabitPatch = {}
    if (name !== habit.name) patch.name = name
    if (sortedDays.join() !== currentDays.join()) patch.weekdays = sortedDays
    if (patch.name === undefined && patch.weekdays === undefined) {
      setEditOpen(false)
      return
    }
    setEditError(null)
    updateMutation.mutate(patch)
  }

  let checkLabel = "Loading..."
  if (day) {
    if (!occurrence) checkLabel = day.isToday ? "Not scheduled today" : "Not scheduled"
    else if (!day.isToday) checkLabel = ticked ? "Checked in" : "Missed"
    else checkLabel = ticked ? "Checked in today" : "Check in today"
  }

  return (
    <>
      <main className="flex flex-1 flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/app-v2/habit"
            className="inline-flex w-fit items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
            Habits
          </Link>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={openEdit}>
              <Pencil aria-hidden="true" />
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                setDeleteError(null)
                setDeleteOpen(true)
              }}
            >
              <Trash2 aria-hidden="true" />
              Delete
            </Button>
          </div>
        </div>

        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Repeat2
                  aria-hidden="true"
                  className={cn("size-5 shrink-0", entityTone.habit.icon)}
                />
                <h1 className="font-heading text-xl leading-snug font-semibold tracking-tight break-words">
                  {habit.name}
                </h1>
                {habit.archived ? <Badge variant="outline">Archived</Badge> : null}
              </div>
              <p className="text-sm text-muted-foreground">{formatSchedule(habit.weekdays)}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {habit.archived ? (
                habit.restoresFrom ? (
                  <>
                    <span className="text-sm text-muted-foreground">Restores tomorrow</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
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
                  disabled={archiveMutation.isPending}
                  onClick={() => archiveMutation.mutate()}
                >
                  {archiveMutation.isPending ? "Saving..." : "Archive habit"}
                </Button>
              )}
            </div>
            {archiveError ? (
              <Alert variant="destructive">
                <AlertDescription>{archiveError}</AlertDescription>
              </Alert>
            ) : null}
          </FramePanel>
        </Frame>

        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Check-in
              </h2>
              <p className="text-sm font-medium">
                {day ? (day.isToday ? "Today" : longDate.format(parseDay(day.date))) : "Today"}
              </p>
            </div>
            <Button
              type="button"
              size="lg"
              className={cn(
                "w-full",
                ticked && day?.isToday ? entityTone.habit.icon : entityTone.habit.solid
              )}
              variant={ticked && day?.isToday ? "outline" : "default"}
              disabled={!canTick || tickMutation.isPending}
              aria-pressed={ticked}
              aria-label={ticked ? "Undo today's check-in" : `Check in ${habit.name} today`}
              onClick={() => day && tickMutation.mutate({ day: day.date, currentlyTicked: ticked })}
            >
              <Check aria-hidden="true" />
              {tickMutation.isPending ? "Saving..." : checkLabel}
            </Button>
          </FramePanel>
        </Frame>

        <div className="grid grid-cols-2 gap-3">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Streak</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-0.5">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">
                {habit.streak}
              </span>
              <span className="text-xs text-muted-foreground">
                {habit.streak === 1 ? "day" : "days"}
              </span>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Last 30 days</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-0.5">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">{rate}%</span>
              <span className="text-xs text-muted-foreground">
                {doneDays.length}/{scheduledDays.length} check-ins
              </span>
            </CardContent>
          </Card>
        </div>

        <Frame spacing="default">
          <FramePanel className="flex flex-col gap-3">
            <section aria-labelledby="history-heading" className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 id="history-heading" className="text-sm font-semibold">
                  Last 30 days
                </h2>
                <span className="text-xs text-muted-foreground">{doneDays.length} done</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-muted-foreground">
                {weekdayHeaders.map((weekday, index) => (
                  <span key={index}>{weekday}</span>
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
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-primary" />
                  Done
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-destructive/50" />
                  Missed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full border border-primary/50" />
                  Scheduled
                </span>
              </div>
            </section>
          </FramePanel>
        </Frame>
      </main>

      <Dialog
        open={editOpen}
        onOpenChange={(nextOpen) => {
          setEditOpen(nextOpen)
          if (!nextOpen) setEditError(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit habit</DialogTitle>
            <DialogDescription>Update the statement or the days it repeats.</DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={saveEdit}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="habit-name" className="text-xs font-medium text-muted-foreground">
                Habit
              </label>
              <Textarea
                id="habit-name"
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                rows={3}
                maxLength={200}
              />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Repeat on</legend>
              <div className="flex flex-wrap gap-2">
                {weekdayOptions.map((option) => {
                  const selected = draftDays.includes(option.value)
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="icon"
                      variant={selected ? "default" : "secondary"}
                      aria-label={option.name}
                      title={option.name}
                      aria-pressed={selected}
                      onClick={() => toggleDraftDay(option.value)}
                    >
                      {option.letter}
                    </Button>
                  )
                })}
              </div>
              <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                <span>{repeatSummary(draftDays)}</span>
                {daysChanged ? (
                  <>
                    <MetaSeparator />
                    <span>Day changes start tomorrow</span>
                  </>
                ) : null}
              </p>
            </fieldset>
            {editError ? (
              <Alert variant="destructive">
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending || !draftName.trim() || draftDays.length === 0}
              >
                {updateMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(nextOpen) => {
          if (deleteMutation.isPending) return
          setDeleteOpen(nextOpen)
          if (!nextOpen) setDeleteError(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete habit?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes “{habit.name}” and all of its check-in history. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError ? (
            <Alert variant="destructive">
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete habit"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
