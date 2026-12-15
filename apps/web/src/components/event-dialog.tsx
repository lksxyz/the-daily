import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Trash2 } from "lucide-react"
import { useState, type FormEvent } from "react"

import { Alert, AlertDescription } from "@/components/reui/alert"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  createEvent,
  deleteEvent,
  updateEvent,
  type EventInput,
  type EventPatch,
  type EventView,
} from "@/lib/api"
import { addDays, defaultEventSlotInTimeZone, eventStartDay } from "@/lib/event"
import { instantFromLocalDateTime, localDateTimeInTimeZone } from "@/lib/timezone"

type EventFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: EventView | null
  initialDate: string
  timeZone: string
  today: string
  tomorrow: string
  onSaved?: (event: EventView) => void
  onRequestDelete?: (event: EventView) => void
}

export function EventFormDialog({
  open,
  onOpenChange,
  editing,
  initialDate,
  timeZone,
  today,
  tomorrow,
  onSaved,
  onRequestDelete,
}: EventFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100svh-2rem)] flex-col overflow-hidden sm:max-w-md">
        {open ? (
          <EventFormBody
            key={editing?.id ?? `new-${initialDate}`}
            editing={editing}
            onOpenChange={onOpenChange}
            initialDate={initialDate}
            timeZone={timeZone}
            today={today}
            tomorrow={tomorrow}
            onSaved={onSaved}
            onRequestDelete={onRequestDelete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function EventFormBody({
  editing,
  onOpenChange,
  initialDate,
  timeZone,
  today,
  tomorrow,
  onSaved,
  onRequestDelete,
}: Omit<EventFormDialogProps, "open">) {
  const queryClient = useQueryClient()
  const slot = defaultEventSlotInTimeZone(timeZone, initialDate, today)
  const [title, setTitle] = useState(() => editing?.title ?? "")
  const [isAllDay, setIsAllDay] = useState(() => editing?.isAllDay ?? false)
  const [startDate, setStartDate] = useState(() => editing?.startDate ?? initialDate)
  const [endDateInclusive, setEndDateInclusive] = useState(() =>
    editing?.endDate ? addDays(editing.endDate, -1) : (editing?.startDate ?? initialDate)
  )
  const [startsAt, setStartsAt] = useState(() =>
    editing?.startsAt
      ? localDateTimeInTimeZone(editing.startsAt, timeZone)
      : editing
        ? ""
        : slot.startsAt
  )
  const [endsAt, setEndsAt] = useState(() =>
    editing?.endsAt ? localDateTimeInTimeZone(editing.endsAt, timeZone) : editing ? "" : slot.endsAt
  )
  const [location, setLocation] = useState(() => editing?.location ?? "")
  const [notes, setNotes] = useState(() => editing?.notes ?? "")
  const [formError, setFormError] = useState<string | null>(null)

  const createMutation = useMutation({
    mutationFn: createEvent,
    onSuccess: handleSaved,
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : "Event could not be created."),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: EventPatch }) => updateEvent(id, patch),
    onSuccess: handleSaved,
    onError: (error) =>
      setFormError(error instanceof Error ? error.message : "Event could not be saved."),
  })

  function handleSaved(event: EventView) {
    queryClient.invalidateQueries({ queryKey: ["events"] })
    queryClient.invalidateQueries({ queryKey: ["day"] })
    onOpenChange(false)
    onSaved?.(event)
  }

  const canEditTime =
    !editing ||
    eventStartDay(editing, timeZone) === today ||
    eventStartDay(editing, timeZone) === tomorrow

  function saveEvent(submitEvent: FormEvent) {
    submitEvent.preventDefault()
    const trimmedTitle = title.trim()

    if (!trimmedTitle) return setFormError("Give the event a title.")

    const locationValue = location.trim() || null
    const notesValue = notes.trim() || null
    let input: EventInput | null = null
    const patch: EventPatch = { title: trimmedTitle, location: locationValue, notes: notesValue }

    if (canEditTime) {
      if (isAllDay) {
        if (!startDate) return setFormError("Pick a start date.")
        const endExclusive = addDays(endDateInclusive || startDate, 1)
        if (endExclusive <= startDate)
          return setFormError("End date must be on or after start date.")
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
        if (!startsAt || !endsAt) return setFormError("Pick a start and end time.")
        let startIso: string
        let endIso: string
        try {
          startIso = instantFromLocalDateTime(startsAt, timeZone)
          endIso = instantFromLocalDateTime(endsAt, timeZone)
        } catch {
          return setFormError("Pick a valid start and end time.")
        }
        if (new Date(endIso) <= new Date(startIso))
          return setFormError("End time must be after start time.")
        const startDay = startsAt.slice(0, 10)
        if (startDay !== today && startDay !== tomorrow)
          return setFormError("Events can start Today or Tomorrow.")
        input = {
          title: trimmedTitle,
          isAllDay: false,
          startsAt: startIso,
          endsAt: endIso,
          location: locationValue,
          notes: notesValue,
        }
        patch.isAllDay = false
        patch.startsAt = startIso
        patch.endsAt = endIso
      }
    }

    setFormError(null)
    if (editing) {
      updateMutation.mutate({ id: editing.id, patch })
      return
    }
    if (!input) return setFormError("Fill in the event details.")
    createMutation.mutate(input)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? "Edit event" : "New event"}</DialogTitle>
        <DialogDescription>Times use your planner timezone ({timeZone}).</DialogDescription>
      </DialogHeader>

      <form id="event-form" className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={saveEvent}>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          <Field>
            <FieldLabel htmlFor="event-title">Title</FieldLabel>
            <Input
              id="event-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Dentist appointment"
              maxLength={500}
              required
            />
          </Field>

          <div className="flex items-center justify-between gap-3">
            <FieldLabel htmlFor="event-all-day">All-day event</FieldLabel>
            <Switch
              id="event-all-day"
              checked={isAllDay}
              disabled={!canEditTime}
              onCheckedChange={setIsAllDay}
            />
          </div>

          {isAllDay ? (
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="event-start-date">Start date</FieldLabel>
                <Input
                  id="event-start-date"
                  type="date"
                  value={startDate}
                  min={today}
                  max={tomorrow}
                  disabled={!canEditTime}
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="event-end-date">End date</FieldLabel>
                <Input
                  id="event-end-date"
                  type="date"
                  value={endDateInclusive}
                  min={startDate}
                  disabled={!canEditTime}
                  onChange={(event) => setEndDateInclusive(event.target.value)}
                />
              </Field>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <Field>
                <FieldLabel htmlFor="event-starts-at">Starts</FieldLabel>
                <Input
                  id="event-starts-at"
                  type="datetime-local"
                  value={startsAt}
                  min={`${today}T00:00`}
                  max={`${tomorrow}T23:59`}
                  disabled={!canEditTime}
                  onChange={(event) => setStartsAt(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="event-ends-at">Ends</FieldLabel>
                <Input
                  id="event-ends-at"
                  type="datetime-local"
                  value={endsAt}
                  min={startsAt || undefined}
                  disabled={!canEditTime}
                  onChange={(event) => setEndsAt(event.target.value)}
                />
              </Field>
            </div>
          )}

          <p className="text-sm text-muted-foreground">
            {!canEditTime
              ? "Date and time can only be edited when this event starts Today or Tomorrow."
              : "Events can start Today or Tomorrow; end date is inclusive."}
          </p>

          <Field>
            <FieldLabel htmlFor="event-location">
              Location <span className="font-normal text-muted-foreground">optional</span>
            </FieldLabel>
            <Input
              id="event-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Office, café, online"
              maxLength={2000}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="event-notes">
              Notes <span className="font-normal text-muted-foreground">optional</span>
            </FieldLabel>
            <Textarea
              id="event-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder="Anything to remember"
              maxLength={10000}
            />
          </Field>

          {formError ? (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter>
          {editing && onRequestDelete ? (
            <Button
              type="button"
              variant="destructive"
              size="icon-lg"
              aria-label={`Delete ${editing.title}`}
              onClick={() => onRequestDelete(editing)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="event-form"
            disabled={createMutation.isPending || updateMutation.isPending || !title.trim()}
          >
            {createMutation.isPending || updateMutation.isPending
              ? "Saving..."
              : editing
                ? "Save changes"
                : "Create event"}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

type DeleteEventDialogProps = {
  event: EventView | null
  onClose: () => void
  onDeleted?: (event: EventView) => void
}

export function DeleteEventDialog({ event, onClose, onDeleted }: DeleteEventDialogProps) {
  const queryClient = useQueryClient()
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const deleteMutation = useMutation({
    mutationFn: (target: EventView) => deleteEvent(target.id),
    onSuccess: (_result, target) => {
      queryClient.invalidateQueries({ queryKey: ["events"] })
      queryClient.invalidateQueries({ queryKey: ["day"] })
      onDeleted?.(target)
      onClose()
    },
    onError: (error) =>
      setDeleteError(error instanceof Error ? error.message : "Event could not be deleted."),
  })

  return (
    <AlertDialog
      open={event !== null}
      onOpenChange={(nextOpen) => {
        if (deleteMutation.isPending) return
        if (!nextOpen) {
          setDeleteError(null)
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete event?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes “{event?.title}” from your events. This can't be undone.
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
            disabled={deleteMutation.isPending || !event}
            onClick={() => {
              if (!event) return
              setDeleteError(null)
              deleteMutation.mutate(event)
            }}
          >
            {deleteMutation.isPending ? "Deleting..." : "Delete event"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
