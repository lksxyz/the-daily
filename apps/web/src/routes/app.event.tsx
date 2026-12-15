import { Dialog } from "@base-ui/react/dialog"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { CalendarPlus, Download, MapPin, Pencil, Plus, Trash2, Upload, X } from "lucide-react"
import { useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { cn } from "cn"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  createEvent,
  deleteEvent,
  exportEvents,
  importEvents,
  listEvents,
  updateEvent,
  type EventInput,
  type EventPatch,
  type EventView,
} from "@/lib/api"

export const Route = createFileRoute("/app/event")({
  component: EventPage,
})

const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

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

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

function currentToday(): string {
  const date = new Date()

  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

function parseDay(day: string): Date {
  const [year, month, date] = day.split("-").map(Number)

  return new Date(year, month - 1, date)
}

function localDateValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function dateTimeLocalValue(date: Date): string {
  return `${localDateValue(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function toDateTimeInput(iso: string): string {
  return dateTimeLocalValue(new Date(iso))
}

function nextSlot(): { startsAt: string; endsAt: string } {
  const start = new Date()
  start.setMinutes(0, 0, 0)
  start.setHours(start.getHours() + 1)
  const end = new Date(start.getTime() + 60 * 60 * 1000)

  return { startsAt: dateTimeLocalValue(start), endsAt: dateTimeLocalValue(end) }
}

function eventStartDay(event: EventView): string {
  if (event.isAllDay) {
    return event.startDate ?? ""
  }

  return event.startsAt ? localDateValue(new Date(event.startsAt)) : ""
}

function eventEnded(event: EventView, today: string): boolean {
  if (event.isAllDay) {
    return (event.endDate ?? event.startDate ?? "") <= today
  }

  const end = event.endsAt ? new Date(event.endsAt).getTime() : Number.NaN

  return Number.isFinite(end) && end <= parseDay(today).getTime()
}

function formatDayLabel(day: string, today: string): string {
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

function formatShortDate(day: string): string {
  return shortDateFormatter.format(new Date(`${day}T00:00:00Z`))
}

function formatEventWhen(event: EventView): string {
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
  const startDay = localDateValue(start)
  const endDay = localDateValue(end)
  const startLabel = timeFormatter.format(start)
  const endLabel = timeFormatter.format(end)

  if (startDay !== endDay) {
    return `${startLabel} – ${formatShortDate(endDay)} ${endLabel}`
  }

  return `${startLabel} – ${endLabel}`
}

function compactUtc(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
}

function googleCalendarUrl(event: EventView, timeZone: string): string {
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

type EventGroup = {
  day: string
  events: EventView[]
}

function groupEvents(events: EventView[], today: string, order: "asc" | "desc"): EventGroup[] {
  const groups = new Map<string, EventView[]>()

  for (const event of events) {
    const startDay = eventStartDay(event)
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

function EventPage() {
  const queryClient = useQueryClient()
  const [today] = useState(currentToday)
  const tomorrow = addDays(today, 1)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [upcomingDays, setUpcomingDays] = useState(30)
  const [pastDays, setPastDays] = useState(30)
  const [googleEvent, setGoogleEvent] = useState<EventView | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [transferMessage, setTransferMessage] = useState<string | null>(null)
  const [transferError, setTransferError] = useState<string | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<EventView | null>(null)
  const [title, setTitle] = useState("")
  const [isAllDay, setIsAllDay] = useState(false)
  const [startDate, setStartDate] = useState(today)
  const [endDateInclusive, setEndDateInclusive] = useState(today)
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")
  const [location, setLocation] = useState("")
  const [notes, setNotes] = useState("")
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EventView | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const upcomingFrom = today
  const upcomingTo = addDays(today, upcomingDays - 1)
  const pastFrom = addDays(today, -pastDays)
  const pastTo = addDays(today, -1)

  const upcomingQuery = useQuery({
    queryKey: ["events", "upcoming", upcomingFrom, upcomingTo],
    queryFn: () => listEvents(upcomingFrom, upcomingTo),
  })
  const pastQuery = useQuery({
    queryKey: ["events", "past", pastFrom, pastTo],
    queryFn: () => listEvents(pastFrom, pastTo),
  })

  function refreshCaches() {
    queryClient.invalidateQueries({ queryKey: ["events"] })
    queryClient.invalidateQueries({ queryKey: ["day"] })
  }

  const createMutation = useMutation({
    mutationFn: (input: EventInput) => createEvent(input),
    onSuccess: (event) => {
      refreshCaches()
      setDialogOpen(false)
      setGoogleEvent(event)
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Event could not be created.")
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: EventPatch }) => updateEvent(id, patch),
    onSuccess: (event) => {
      refreshCaches()
      setDialogOpen(false)
      setGoogleEvent(event)
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Event could not be saved.")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: (_result, id) => {
      refreshCaches()
      setGoogleEvent((current) => (current?.id === id ? null : current))
      setDeleteTarget(null)
      setDeleteError(null)
    },
    onError: (error) => {
      setDeleteError(error instanceof Error ? error.message : "Event could not be deleted.")
    },
  })

  const upcomingEvents = (upcomingQuery.data ?? []).filter((event) => !eventEnded(event, today))
  const pastEvents = (pastQuery.data ?? []).filter((event) => eventEnded(event, today))
  const upcomingGroups = groupEvents(upcomingEvents, today, "asc")
  const pastGroups = groupEvents(pastEvents, today, "desc")
  const loading = upcomingQuery.isPending || pastQuery.isPending
  const failed = upcomingQuery.isError || pastQuery.isError
  const canEditTime =
    !editing || eventStartDay(editing) === today || eventStartDay(editing) === tomorrow

  function openCreate() {
    const slot = nextSlot()
    setEditing(null)
    setTitle("")
    setIsAllDay(false)
    setStartDate(today)
    setEndDateInclusive(today)
    setStartsAt(slot.startsAt)
    setEndsAt(slot.endsAt)
    setLocation("")
    setNotes("")
    setFormError(null)
    setDialogOpen(true)
  }

  function openEdit(event: EventView) {
    setEditing(event)
    setTitle(event.title)
    setIsAllDay(event.isAllDay)
    setStartDate(event.startDate ?? today)
    setEndDateInclusive(event.endDate ? addDays(event.endDate, -1) : (event.startDate ?? today))
    setStartsAt(event.startsAt ? toDateTimeInput(event.startsAt) : "")
    setEndsAt(event.endsAt ? toDateTimeInput(event.endsAt) : "")
    setLocation(event.location ?? "")
    setNotes(event.notes ?? "")
    setFormError(null)
    setDialogOpen(true)
  }

  function saveEvent(submitEvent: FormEvent) {
    submitEvent.preventDefault()
    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      setFormError("Give the event a title.")
      return
    }

    const locationValue = location.trim() || null
    const notesValue = notes.trim() || null
    let input: EventInput | null = null
    const patch: EventPatch = { title: trimmedTitle, location: locationValue, notes: notesValue }

    if (canEditTime) {
      if (isAllDay) {
        if (!startDate) {
          setFormError("Pick a start date.")
          return
        }

        const endExclusive = addDays(endDateInclusive || startDate, 1)

        if (endExclusive <= startDate) {
          setFormError("End date must be on or after start date.")
          return
        }

        input = {
          title: trimmedTitle,
          isAllDay: true,
          startDate,
          endDate: endExclusive,
          location: locationValue,
          notes: notesValue,
        }
        patch.isAllDay = true
        patch.startDate = startDate
        patch.endDate = endExclusive
      } else {
        if (!startsAt || !endsAt) {
          setFormError("Pick a start and end time.")
          return
        }

        const start = new Date(startsAt)
        const end = new Date(endsAt)

        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
          setFormError("Pick a valid start and end time.")
          return
        }

        if (end <= start) {
          setFormError("End time must be after start time.")
          return
        }

        const startDay = localDateValue(start)

        if (startDay !== today && startDay !== tomorrow) {
          setFormError("Events can start Today or Tomorrow.")
          return
        }

        input = {
          title: trimmedTitle,
          isAllDay: false,
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          location: locationValue,
          notes: notesValue,
        }
        patch.isAllDay = false
        patch.startsAt = start.toISOString()
        patch.endsAt = end.toISOString()
      }
    }

    setFormError(null)

    if (editing) {
      updateMutation.mutate({ id: editing.id, patch })
      return
    }

    if (!input) {
      setFormError("Fill in the event details.")
      return
    }

    createMutation.mutate(input)
  }

  async function handleImport(changeEvent: ChangeEvent<HTMLInputElement>) {
    const file = changeEvent.target.files?.[0]
    changeEvent.target.value = ""

    if (!file) {
      return
    }

    setImporting(true)
    setTransferMessage(null)
    setTransferError(null)

    try {
      const result = await importEvents(file)
      setTransferMessage(
        `Imported: ${result.added} added, ${result.skipped} skipped, ${result.failed} failed.`
      )
      refreshCaches()
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : "Events could not be imported.")
    } finally {
      setImporting(false)
    }
  }

  async function handleExport() {
    setExporting(true)
    setTransferMessage(null)
    setTransferError(null)

    try {
      const blob = await exportEvents()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = "the-daily.ics"
      anchor.click()
      URL.revokeObjectURL(url)
      setTransferMessage("Events exported.")
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : "Events could not be exported.")
    } finally {
      setExporting(false)
    }
  }

  function renderEventCard(event: EventView, ended: boolean) {
    return (
      <li
        key={event.id}
        className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-base leading-snug font-medium break-words">{event.title}</p>
          <p className="text-sm text-muted-foreground">{formatEventWhen(event)}</p>
          {event.location ? (
            <p className="inline-flex items-start gap-1 text-sm break-words text-muted-foreground">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {event.location}
            </p>
          ) : null}
          {event.notes ? (
            <p className="text-sm break-words whitespace-pre-wrap text-muted-foreground">
              {event.notes}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={googleCalendarUrl(event, browserTimeZone)}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 gap-1.5")}
          >
            <CalendarPlus aria-hidden="true" className="size-4" />
            Google Calendar
          </a>
          {!ended ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 gap-1.5"
                aria-label={`Edit ${event.title}`}
                onClick={() => openEdit(event)}
              >
                <Pencil aria-hidden="true" className="size-4" />
                Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 gap-1.5 text-destructive hover:text-destructive"
                aria-label={`Delete ${event.title}`}
                onClick={() => {
                  setDeleteError(null)
                  setDeleteTarget(event)
                }}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </li>
    )
  }

  return (
    <>
      <main className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-col gap-3 border-b border-border bg-background p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="font-heading text-2xl font-semibold">Events</h1>
              <p className="text-sm text-muted-foreground">Your scheduled events.</p>
            </div>
            <Button
              type="button"
              size="lg"
              className="h-11 shrink-0 gap-1.5 rounded-full px-4"
              onClick={openCreate}
            >
              <Plus aria-hidden="true" className="size-4" />
              New event
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload aria-hidden="true" className="size-4" />
              {importing ? "Importing..." : "Import .ics"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5"
              disabled={exporting}
              onClick={handleExport}
            >
              <Download aria-hidden="true" className="size-4" />
              {exporting ? "Exporting..." : "Export .ics"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ics,text/calendar"
              className="sr-only"
              aria-label="Import .ics file"
              onChange={handleImport}
            />
          </div>
          {transferMessage ? (
            <p role="status" className="text-sm text-muted-foreground">
              {transferMessage}
            </p>
          ) : null}
          {transferError ? (
            <p role="alert" className="text-sm text-destructive">
              {transferError}
            </p>
          ) : null}
        </header>

        <div className="flex flex-col gap-4 p-4">
          {googleEvent ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-2xl bg-secondary p-4 text-secondary-foreground"
            >
              <p className="text-sm font-medium">
                Event saved. Add “{googleEvent.title}” to Google Calendar too?
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={googleCalendarUrl(googleEvent, browserTimeZone)}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ size: "sm" }), "h-9 gap-1.5")}
                >
                  <CalendarPlus aria-hidden="true" className="size-4" />
                  Open in Google Calendar
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9"
                  onClick={() => setGoogleEvent(null)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ) : null}

          {loading ? (
            <div className="flex flex-col gap-3" aria-busy="true">
              <div className="h-[6.5rem] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
              <div className="h-[6.5rem] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
              <p className="sr-only">Loading events</p>
            </div>
          ) : failed ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground" role="alert">
                We could not load your events. Check your connection and try again.
              </p>
              <Button
                variant="outline"
                className="self-start"
                onClick={() => {
                  upcomingQuery.refetch()
                  pastQuery.refetch()
                }}
              >
                Try again
              </Button>
            </div>
          ) : (
            <>
              <section className="flex flex-col gap-4" aria-labelledby="upcoming-heading">
                <h2 id="upcoming-heading" className="text-sm font-semibold">
                  Upcoming
                </h2>
                {upcomingGroups.length === 0 ? (
                  <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
                    No upcoming events.
                  </p>
                ) : (
                  upcomingGroups.map((group) => (
                    <div key={group.day} className="flex flex-col gap-2">
                      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                        {formatDayLabel(group.day, today)}
                      </h3>
                      <ul className="flex flex-col gap-3">
                        {group.events.map((event) => renderEventCard(event, false))}
                      </ul>
                    </div>
                  ))
                )}
                {upcomingDays < 360 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 self-start"
                    onClick={() => setUpcomingDays((days) => Math.min(days + 30, 360))}
                  >
                    Show more
                  </Button>
                ) : null}
              </section>

              {pastEvents.length > 0 || pastDays > 30 ? (
                <section
                  className="flex flex-col gap-4 border-t border-border pt-4"
                  aria-labelledby="past-heading"
                >
                  <h2 id="past-heading" className="text-sm font-semibold">
                    Past
                  </h2>
                  {pastGroups.length === 0 ? (
                    <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
                      No past events in this range.
                    </p>
                  ) : (
                    pastGroups.map((group) => (
                      <div key={group.day} className="flex flex-col gap-2">
                        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                          {formatDayLabel(group.day, today)}
                        </h3>
                        <ul className="flex flex-col gap-3">
                          {group.events.map((event) => renderEventCard(event, true))}
                        </ul>
                      </div>
                    ))
                  )}
                  {pastDays < 360 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 self-start"
                      onClick={() => setPastDays((days) => Math.min(days + 30, 360))}
                    >
                      Show more
                    </Button>
                  ) : null}
                </section>
              ) : null}
            </>
          )}
        </div>
      </main>

      <Dialog.Root
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          setDialogOpen(nextOpen)

          if (!nextOpen) {
            setFormError(null)
          }
        }}
      >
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
                {editing ? "Edit event" : "New event"}
              </Dialog.Title>
              <Dialog.Description className="mt-1 pr-10 text-base text-muted-foreground">
                Times use your local timezone ({browserTimeZone}).
              </Dialog.Description>
              <form className="mt-5 flex min-h-0 flex-1 flex-col" onSubmit={saveEvent}>
                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-1">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Title</span>
                    <input
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Dentist appointment"
                      maxLength={500}
                      className={inputClass}
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">All-day event</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isAllDay}
                      aria-label="All-day event"
                      disabled={!canEditTime}
                      onClick={() => setIsAllDay((value) => !value)}
                      className={cn(
                        "relative h-7 w-12 shrink-0 touch-manipulation rounded-full transition-colors duration-150 ease-[var(--ease-out)] disabled:opacity-50",
                        isAllDay ? "bg-primary" : "bg-secondary"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none block size-5 rounded-full bg-background shadow transition-transform duration-150 ease-[var(--ease-out)]",
                          isAllDay ? "translate-x-6" : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>

                  {isAllDay ? (
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          Start date
                        </span>
                        <input
                          type="date"
                          value={startDate}
                          min={today}
                          max={tomorrow}
                          disabled={!canEditTime}
                          onChange={(event) => setStartDate(event.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">End date</span>
                        <input
                          type="date"
                          value={endDateInclusive}
                          min={startDate}
                          disabled={!canEditTime}
                          onChange={(event) => setEndDateInclusive(event.target.value)}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">Starts</span>
                        <input
                          type="datetime-local"
                          value={startsAt}
                          min={`${today}T00:00`}
                          max={`${tomorrow}T23:59`}
                          disabled={!canEditTime}
                          onChange={(event) => setStartsAt(event.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">Ends</span>
                        <input
                          type="datetime-local"
                          value={endsAt}
                          min={startsAt || undefined}
                          disabled={!canEditTime}
                          onChange={(event) => setEndsAt(event.target.value)}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  )}

                  {!canEditTime ? (
                    <p className="text-sm text-muted-foreground">
                      Date and time can only be edited when this event starts Today or Tomorrow.
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Events can start Today or Tomorrow; end date is inclusive.
                    </p>
                  )}

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Location <span className="font-normal opacity-70">optional</span>
                    </span>
                    <input
                      value={location}
                      onChange={(event) => setLocation(event.target.value)}
                      placeholder="Office, café, online"
                      maxLength={2000}
                      className={inputClass}
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Notes <span className="font-normal opacity-70">optional</span>
                    </span>
                    <textarea
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                      placeholder="Anything to remember"
                      maxLength={10000}
                      className="min-h-24 w-full resize-none rounded-xl border border-input bg-background p-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </label>
                </div>
                <div className="mt-4 flex shrink-0 flex-col gap-3 border-t border-border pt-4">
                  {formError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {formError}
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 flex-1"
                      onClick={() => setDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="h-11 flex-1"
                      disabled={
                        createMutation.isPending || updateMutation.isPending || !title.trim()
                      }
                    >
                      {createMutation.isPending || updateMutation.isPending
                        ? "Saving..."
                        : editing
                          ? "Save changes"
                          : "Create event"}
                    </Button>
                  </div>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 ease-[var(--ease-out)] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
          <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Dialog.Popup className="relative w-full max-w-md rounded-2xl bg-background p-4 text-foreground shadow-xl outline-none transition-[scale,opacity] duration-200 ease-[var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
              <Dialog.Title className="font-heading text-xl font-semibold">
                Delete event?
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-base text-muted-foreground">
                This removes “{deleteTarget?.title}” from your events. This can&apos;t be undone.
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
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11 flex-1"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
                >
                  {deleteMutation.isPending ? "Deleting..." : "Delete event"}
                </Button>
              </div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
