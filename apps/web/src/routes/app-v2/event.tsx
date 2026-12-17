import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import {
  CalendarDays,
  CalendarPlus,
  CircleCheck,
  Download,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react"
import { cn } from "cn"
import { useEffect, useRef, useState, type ChangeEvent } from "react"

import { entityTone, PageHeader } from "@/components/app-ui"
import { DeleteEventDialog, EventFormDialog } from "@/components/event-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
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

export const Route = createFileRoute("/app-v2/event")({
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
    if (!file) return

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
      <FramePanel key={event.id} className="flex flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-start gap-2">
            <CalendarDays
              aria-hidden="true"
              className={cn("mt-0.5 size-4 shrink-0", entityTone.event.icon)}
            />
            <p className="text-sm leading-snug font-medium break-words">{event.title}</p>
          </div>
          <p className="text-xs text-muted-foreground">{formatEventWhen(event, timeZone)}</p>
          {event.location ? (
            <p className="flex items-start gap-1.5 text-xs break-words text-muted-foreground">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{event.location}</span>
            </p>
          ) : null}
          {event.notes ? (
            <p className="text-xs break-words whitespace-pre-wrap text-muted-foreground">
              {event.notes}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href={googleCalendarUrl(event, timeZone)}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <CalendarPlus aria-hidden="true" className={entityTone.event.icon} />
            Google Calendar
          </Button>
          {!ended ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Edit ${event.title}`}
                onClick={() => openEdit(event)}
              >
                <Pencil aria-hidden="true" />
                Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                aria-label={`Delete ${event.title}`}
                onClick={() => setDeleteTarget(event)}
              >
                <Trash2 aria-hidden="true" />
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </FramePanel>
    )
  }

  return (
    <>
      <main className="flex flex-1 flex-col gap-3 p-3">
        <PageHeader
          title="Events"
          description="Your scheduled events."
          icon={CalendarDays}
          iconClassName={entityTone.event.icon}
          actions={
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus aria-hidden="true" />
              New event
            </Button>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload aria-hidden="true" />
            {importing ? "Importing..." : "Import .ics"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exporting}
            onClick={handleExport}
          >
            <Download aria-hidden="true" />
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
          <Alert variant="success" role="status">
            <CircleCheck aria-hidden="true" />
            <AlertDescription>{transferMessage}</AlertDescription>
          </Alert>
        ) : null}
        {transferError ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{transferError}</AlertDescription>
          </Alert>
        ) : null}

        {googleEvent ? (
          <Alert variant="info">
            <CalendarPlus aria-hidden="true" />
            <AlertTitle>Event saved</AlertTitle>
            <AlertDescription className="flex flex-col gap-2">
              <span>Add “{googleEvent.title}” to Google Calendar too?</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  nativeButton={false}
                  render={
                    <a
                      href={googleCalendarUrl(googleEvent, timeZone)}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                >
                  <CalendarPlus aria-hidden="true" />
                  Open in Google Calendar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setGoogleEvent(null)}
                >
                  Dismiss
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Frame spacing="default">
              <FramePanel className="flex flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-6 w-40" />
              </FramePanel>
            </Frame>
            <Frame spacing="default">
              <FramePanel className="flex flex-col gap-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/4" />
              </FramePanel>
            </Frame>
            <p className="sr-only">Loading events</p>
          </div>
        ) : failed ? (
          <div className="flex flex-col gap-3">
            <Alert variant="destructive">
              <AlertDescription>
                We could not load your events. Check your connection and try again.
              </AlertDescription>
            </Alert>
            <Button
              variant="outline"
              size="sm"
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
            <section className="flex flex-col gap-3" aria-labelledby="upcoming-heading">
              <div className="flex items-center gap-2">
                <h2 id="upcoming-heading" className="text-sm font-semibold">
                  Upcoming
                </h2>
                <Badge variant="outline">{upcomingEvents.length}</Badge>
              </div>
              {upcomingGroups.length === 0 ? (
                <Frame spacing="default">
                  <FramePanel>
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <CalendarPlus />
                        </EmptyMedia>
                        <EmptyTitle>No upcoming events</EmptyTitle>
                        <EmptyDescription>Create one or import an .ics file.</EmptyDescription>
                      </EmptyHeader>
                      <EmptyContent>
                        <Button type="button" size="sm" onClick={openCreate}>
                          New event
                        </Button>
                      </EmptyContent>
                    </Empty>
                  </FramePanel>
                </Frame>
              ) : (
                upcomingGroups.map((group) => (
                  <div key={group.day} className="flex flex-col gap-2">
                    <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {formatDayLabel(group.day, today)}
                    </h3>
                    <Frame spacing="default" stacked>
                      {group.events.map((event) => renderEventCard(event, false))}
                    </Frame>
                  </div>
                ))
              )}
              {upcomingDays < 360 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={() => setUpcomingDays((days) => Math.min(days + 30, 360))}
                >
                  Show more
                </Button>
              ) : null}
            </section>

            {pastEvents.length > 0 || pastDays > 30 ? (
              <section
                className="flex flex-col gap-3 border-t border-border pt-3"
                aria-labelledby="past-heading"
              >
                <div className="flex items-center gap-2">
                  <h2 id="past-heading" className="text-sm font-semibold">
                    Past
                  </h2>
                  <Badge variant="outline">{pastEvents.length}</Badge>
                </div>
                {pastGroups.length === 0 ? (
                  <Frame spacing="default">
                    <FramePanel>
                      <Empty>
                        <EmptyHeader>
                          <EmptyTitle>No past events in this range</EmptyTitle>
                          <EmptyDescription>
                            Expand the range to look further back.
                          </EmptyDescription>
                        </EmptyHeader>
                        {pastDays < 360 ? (
                          <EmptyContent>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setPastDays((days) => Math.min(days + 30, 360))}
                            >
                              Show older
                            </Button>
                          </EmptyContent>
                        ) : null}
                      </Empty>
                    </FramePanel>
                  </Frame>
                ) : (
                  pastGroups.map((group) => (
                    <div key={group.day} className="flex flex-col gap-2">
                      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                        {formatDayLabel(group.day, today)}
                      </h3>
                      <Frame spacing="default" stacked>
                        {group.events.map((event) => renderEventCard(event, true))}
                      </Frame>
                    </div>
                  ))
                )}
                {pastDays < 360 && pastGroups.length > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={() => setPastDays((days) => Math.min(days + 30, 360))}
                  >
                    Show more
                  </Button>
                ) : null}
              </section>
            ) : null}
          </>
        )}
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
