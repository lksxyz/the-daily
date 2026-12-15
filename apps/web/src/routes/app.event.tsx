import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { CalendarPlus, Download, MapPin, Pencil, Plus, Trash2, Upload } from "lucide-react"
import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { cn } from "cn"

import { DeleteEventDialog, EventFormDialog } from "@/components/event-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { exportEvents, importEvents, listEvents, type EventView } from "@/lib/api"
import {
  addDays,
  eventEnded,
  formatDayLabel,
  formatEventWhen,
  googleCalendarUrl,
  groupEvents,
} from "@/lib/event"
import { todayInTimeZone, useTimeZone } from "@/lib/timezone"

export const Route = createFileRoute("/app/event")({
  component: EventPage,
})

function EventPage() {
  const queryClient = useQueryClient()
  const { timeZone, ensureStoredTimeZone } = useTimeZone()
  const today = todayInTimeZone(timeZone)
  const tomorrow = addDays(today, 1)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    ensureStoredTimeZone()
  }, [ensureStoredTimeZone])

  const [upcomingDays, setUpcomingDays] = useState(30)
  const [pastDays, setPastDays] = useState(30)
  const [googleEvent, setGoogleEvent] = useState<EventView | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [transferMessage, setTransferMessage] = useState<string | null>(null)
  const [transferError, setTransferError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EventView | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EventView | null>(null)

  const upcomingFrom = today
  const upcomingTo = addDays(today, upcomingDays - 1)
  const pastFrom = addDays(today, -pastDays)
  const pastTo = addDays(today, -1)

  const upcomingQuery = useQuery({
    queryKey: ["events", "upcoming", timeZone, upcomingFrom, upcomingTo],
    queryFn: () => listEvents(upcomingFrom, upcomingTo),
  })
  const pastQuery = useQuery({
    queryKey: ["events", "past", timeZone, pastFrom, pastTo],
    queryFn: () => listEvents(pastFrom, pastTo),
  })

  function refreshCaches() {
    queryClient.invalidateQueries({ queryKey: ["events"] })
    queryClient.invalidateQueries({ queryKey: ["day"] })
  }

  const upcomingEvents = (upcomingQuery.data ?? []).filter(
    (event) => !eventEnded(event, today, timeZone)
  )
  const pastEvents = (pastQuery.data ?? []).filter((event) => eventEnded(event, today, timeZone))
  const upcomingGroups = groupEvents(upcomingEvents, today, "asc", timeZone)
  const pastGroups = groupEvents(pastEvents, today, "desc", timeZone)
  const loading = upcomingQuery.isPending || pastQuery.isPending
  const failed = upcomingQuery.isError || pastQuery.isError

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(event: EventView) {
    setEditing(event)
    setFormOpen(true)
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
          <p className="text-sm text-muted-foreground">{formatEventWhen(event, timeZone)}</p>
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
            href={googleCalendarUrl(event, timeZone)}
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
                onClick={() => setDeleteTarget(event)}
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
                  href={googleCalendarUrl(googleEvent, timeZone)}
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

      <EventFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        initialDate={today}
        timeZone={timeZone}
        today={today}
        tomorrow={tomorrow}
        onSaved={setGoogleEvent}
      />
      <DeleteEventDialog
        event={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(target) =>
          setGoogleEvent((current) => (current?.id === target.id ? null : current))
        }
      />
    </>
  )
}
