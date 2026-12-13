import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import type { ChangeEvent, FormEvent } from "react"
import { useState } from "react"

import { googleCalendarUrl } from "@the-daily/shared/ics"
import type { Item } from "@the-daily/shared/items"

import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createItem, importIcs, listItems, removeItem, updateItem } from "@/lib/api"
import { formatEventRange, fromDateTimeInput, toDateTimeInput } from "@/lib/dates"

export const Route = createFileRoute("/app/events")({
  component: EventsPage,
})

interface EventDraft {
  title: string
  startAt: string
  endAt: string
  location: string
  notes: string
  allDay: boolean
}

const EMPTY_DRAFT: EventDraft = {
  title: "",
  startAt: "",
  endAt: "",
  location: "",
  notes: "",
  allDay: false,
}

function EventFields({
  draft,
  onChange,
  idPrefix,
}: {
  draft: EventDraft
  onChange: (patch: Partial<EventDraft>) => void
  idPrefix: string
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="flex flex-col gap-1 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-title`}>Title</Label>
        <Input
          id={`${idPrefix}-title`}
          value={draft.title}
          onChange={(event) => onChange({ title: event.target.value })}
          placeholder="Event title"
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-start`}>Starts</Label>
        <Input
          id={`${idPrefix}-start`}
          type="datetime-local"
          value={draft.startAt}
          onChange={(event) => onChange({ startAt: event.target.value })}
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-end`}>Ends</Label>
        <Input
          id={`${idPrefix}-end`}
          type="datetime-local"
          value={draft.endAt}
          onChange={(event) => onChange({ endAt: event.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-location`}>Location</Label>
        <Input
          id={`${idPrefix}-location`}
          value={draft.location}
          onChange={(event) => onChange({ location: event.target.value })}
          placeholder="Optional"
        />
      </div>
      <label className="flex items-end gap-2 pb-1.5 text-sm">
        <Checkbox
          checked={draft.allDay}
          onCheckedChange={(checked) => onChange({ allDay: checked })}
        />
        All day
      </label>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-notes`}>Notes</Label>
        <Textarea
          id={`${idPrefix}-notes`}
          value={draft.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          placeholder="Optional"
        />
      </div>
    </div>
  )
}

function EventsPage() {
  const queryClient = useQueryClient()
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["items", "event"] })
  }
  const items = useQuery({
    queryKey: ["items", "event"],
    queryFn: () => listItems("event"),
  })
  const create = useMutation({
    mutationFn: (draft: EventDraft) => {
      const startAt = fromDateTimeInput(draft.startAt)

      if (!startAt) {
        throw new Error("Pick a start time")
      }

      return createItem({
        kind: "event",
        title: draft.title.trim(),
        startAt,
        endAt: fromDateTimeInput(draft.endAt),
        location: draft.location.trim() || null,
        notes: draft.notes.trim() || null,
        allDay: draft.allDay,
      })
    },
    onSuccess: () => {
      invalidate()
      setDraft(EMPTY_DRAFT)
      setFormError(null)
    },
  })
  const update = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: EventDraft }) => {
      const startAt = fromDateTimeInput(draft.startAt)

      if (!startAt) {
        throw new Error("Pick a start time")
      }

      return updateItem(id, {
        title: draft.title.trim(),
        startAt,
        endAt: fromDateTimeInput(draft.endAt),
        location: draft.location.trim() || null,
        notes: draft.notes.trim() || null,
        allDay: draft.allDay,
      })
    },
    onSuccess: () => {
      invalidate()
      setEditingId(null)
    },
  })
  const remove = useMutation({
    mutationFn: removeItem,
    onSuccess: invalidate,
  })
  const importMutation = useMutation({
    mutationFn: importIcs,
    onSuccess: (result) => {
      invalidate()
      setImportMessage(`Imported ${result.imported} event(s), skipped ${result.skipped}.`)
    },
    onError: (error) => setImportMessage(error.message),
  })

  const [draft, setDraft] = useState<EventDraft>(EMPTY_DRAFT)
  const [formError, setFormError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<EventDraft>(EMPTY_DRAFT)
  const [importMessage, setImportMessage] = useState<string | null>(null)

  function submitCreate(event: FormEvent) {
    event.preventDefault()
    setFormError(null)

    if (!draft.title.trim() || !draft.startAt) {
      setFormError("Title and start time are required.")
      return
    }

    create.mutate(draft)
  }

  function startEdit(item: Item) {
    setEditingId(item.id)
    setEditDraft({
      title: item.title,
      startAt: toDateTimeInput(item.startAt),
      endAt: toDateTimeInput(item.endAt),
      location: item.location ?? "",
      notes: item.notes ?? "",
      allDay: item.allDay,
    })
  }

  function submitEdit(event: FormEvent) {
    event.preventDefault()

    if (!editingId || !editDraft.title.trim()) {
      return
    }

    update.mutate({ id: editingId, draft: editDraft })
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""

    if (!file) {
      return
    }

    setImportMessage(null)
    importMutation.mutate(await file.text())
  }

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="font-heading text-2xl font-semibold">Events</h1>
        <p className="text-sm text-muted-foreground">
          Calendar events with manual .ics import and export.
        </p>
      </header>

      <form onSubmit={submitCreate} className="flex flex-col gap-3 rounded-lg border p-4">
        <EventFields
          draft={draft}
          onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
          idPrefix="new-event"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={create.isPending}>
            Add event
          </Button>
          {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
          {create.error ? <p className="text-sm text-destructive">{create.error.message}</p> : null}
        </div>
      </form>

      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-medium">Calendar file</p>
            <p className="text-sm text-muted-foreground">
              Import or export .ics manually. Nothing syncs automatically.
            </p>
          </div>
          <a
            href="/api/events/export"
            download
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Export .ics
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            accept=".ics,text/calendar"
            onChange={handleFile}
            aria-label="Import .ics file"
            className="text-sm"
          />
          {importMutation.isPending ? (
            <span className="text-sm text-muted-foreground">Importing…</span>
          ) : null}
        </div>
        {importMessage ? <p className="text-sm text-muted-foreground">{importMessage}</p> : null}
      </div>

      <div className="flex flex-col gap-2">
        {items.isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
        {items.error ? <p className="text-sm text-destructive">{items.error.message}</p> : null}
        {items.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events yet.</p>
        ) : null}

        {items.data?.map((item) => {
          const googleUrl = item.startAt
            ? googleCalendarUrl({
                title: item.title,
                notes: item.notes,
                location: item.location,
                startAt: item.startAt,
                endAt: item.endAt,
                allDay: item.allDay,
              })
            : null

          return (
            <div key={item.id} className="flex flex-col gap-3 rounded-lg border p-3">
              {editingId === item.id ? (
                <form onSubmit={submitEdit} className="flex flex-col gap-3">
                  <EventFields
                    draft={editDraft}
                    onChange={(patch) => setEditDraft((current) => ({ ...current, ...patch }))}
                    idPrefix={`edit-event-${item.id}`}
                  />
                  <div className="flex items-center gap-1">
                    <Button type="submit" size="sm" disabled={update.isPending}>
                      Save
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatEventRange(item.startAt, item.endAt, item.allDay)}
                    </p>
                    {item.location ? (
                      <p className="text-sm text-muted-foreground">{item.location}</p>
                    ) : null}
                    {item.notes ? (
                      <p className="mt-1 text-sm text-muted-foreground">{item.notes}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {googleUrl ? (
                      <a
                        href={googleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonVariants({ variant: "ghost", size: "sm" })}
                      >
                        Google Calendar
                      </a>
                    ) : null}
                    <a
                      href={`/api/items/${item.id}/ics`}
                      download
                      className={buttonVariants({ variant: "ghost", size: "sm" })}
                    >
                      Download .ics
                    </a>
                    <Button size="sm" variant="ghost" onClick={() => startEdit(item)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => remove.mutate(item.id)}>
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
