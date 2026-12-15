import { Dialog } from "@base-ui/react/dialog"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Trash2, X } from "lucide-react"
import { useEffect, useState, type FormEvent } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  createEvent,
  deleteEvent,
  updateEvent,
  type EventInput,
  type EventPatch,
  type EventView,
} from "@/lib/api"
import {
  addDays,
  defaultEventSlotInTimeZone,
  eventStartDay,
} from "@/lib/event"
import { instantFromLocalDateTime, localDateTimeInTimeZone } from "@/lib/timezone"

const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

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
  const queryClient = useQueryClient()
  const [title, setTitle] = useState("")
  const [isAllDay, setIsAllDay] = useState(false)
  const [startDate, setStartDate] = useState(today)
  const [endDateInclusive, setEndDateInclusive] = useState(today)
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")
  const [location, setLocation] = useState("")
  const [notes, setNotes] = useState("")
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    if (editing) {
      setTitle(editing.title)
      setIsAllDay(editing.isAllDay)
      setStartDate(editing.startDate ?? today)
      setEndDateInclusive(editing.endDate ? addDays(editing.endDate, -1) : (editing.startDate ?? today))
      setStartsAt(editing.startsAt ? localDateTimeInTimeZone(editing.startsAt, timeZone) : "")
      setEndsAt(editing.endsAt ? localDateTimeInTimeZone(editing.endsAt, timeZone) : "")
      setLocation(editing.location ?? "")
      setNotes(editing.notes ?? "")
    } else {
      const slot = defaultEventSlotInTimeZone(timeZone, initialDate, today)
      setTitle("")
      setIsAllDay(false)
      setStartDate(initialDate)
      setEndDateInclusive(initialDate)
      setStartsAt(slot.startsAt)
      setEndsAt(slot.endsAt)
      setLocation("")
      setNotes("")
    }

    setFormError(null)
  }, [open, editing, initialDate, timeZone, today])

  const createMutation = useMutation({
    mutationFn: createEvent,
    onSuccess: handleSaved,
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Event could not be created.")
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: EventPatch }) => updateEvent(id, patch),
    onSuccess: handleSaved,
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Event could not be saved.")
    },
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

        let startIso: string
        let endIso: string

        try {
          startIso = instantFromLocalDateTime(startsAt, timeZone)
          endIso = instantFromLocalDateTime(endsAt, timeZone)
        } catch {
          setFormError("Pick a valid start and end time.")
          return
        }

        if (new Date(endIso) <= new Date(startIso)) {
          setFormError("End time must be after start time.")
          return
        }

        const startDay = startsAt.slice(0, 10)

        if (startDay !== today && startDay !== tomorrow) {
          setFormError("Events can start Today or Tomorrow.")
          return
        }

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

    if (!input) {
      setFormError("Fill in the event details.")
      return
    }

    createMutation.mutate(input)
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen)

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
              Times use your planner timezone ({timeZone}).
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
                      <span className="text-xs font-medium text-muted-foreground">Start date</span>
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
                  {editing && onRequestDelete ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-lg"
                      className="h-11 w-11 shrink-0"
                      aria-label={`Delete ${editing.title}`}
                      onClick={() => onRequestDelete(editing)}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1"
                    onClick={() => onOpenChange(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-11 flex-1"
                    disabled={createMutation.isPending || updateMutation.isPending || !title.trim()}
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

  useEffect(() => {
    if (event) {
      setDeleteError(null)
    }
  }, [event])

  const deleteMutation = useMutation({
    mutationFn: (target: EventView) => deleteEvent(target.id),
    onSuccess: (_result, target) => {
      queryClient.invalidateQueries({ queryKey: ["events"] })
      queryClient.invalidateQueries({ queryKey: ["day"] })
      onDeleted?.(target)
      onClose()
    },
    onError: (error) => {
      setDeleteError(error instanceof Error ? error.message : "Event could not be deleted.")
    },
  })

  return (
    <Dialog.Root
      open={event !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setDeleteError(null)
          onClose()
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
              This removes “{event?.title}” from your events. This can&apos;t be undone.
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
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="h-11 flex-1"
                disabled={deleteMutation.isPending || !event}
                onClick={() => event && deleteMutation.mutate(event)}
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete event"}
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
