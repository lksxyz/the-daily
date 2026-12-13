import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import type { FormEvent } from "react"
import { useState } from "react"

import type { Item, UpdateItemInput } from "@the-daily/shared/items"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { createItem, listItems, removeItem, updateItem } from "@/lib/api"
import { formatDateTime, fromDateTimeInput, toDateTimeInput } from "@/lib/dates"

export const Route = createFileRoute("/app/tasks")({
  component: TasksPage,
})

function TasksPage() {
  const queryClient = useQueryClient()
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["items", "task"] })
  }
  const items = useQuery({
    queryKey: ["items", "task"],
    queryFn: () => listItems("task"),
  })
  const create = useMutation({
    mutationFn: (input: { title: string; dueAt: string | null }) =>
      createItem({ kind: "task", title: input.title, dueAt: input.dueAt }),
    onSuccess: invalidate,
  })
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateItemInput }) => updateItem(id, patch),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: removeItem,
    onSuccess: invalidate,
  })

  const [title, setTitle] = useState("")
  const [dueAt, setDueAt] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [editDueAt, setEditDueAt] = useState("")

  function submitCreate(event: FormEvent) {
    event.preventDefault()

    if (!title.trim()) {
      return
    }

    create.mutate(
      { title: title.trim(), dueAt: fromDateTimeInput(dueAt) },
      {
        onSuccess: () => {
          setTitle("")
          setDueAt("")
        },
      }
    )
  }

  function startEdit(item: Item) {
    setEditingId(item.id)
    setEditTitle(item.title)
    setEditDueAt(toDateTimeInput(item.dueAt))
  }

  function submitEdit(event: FormEvent) {
    event.preventDefault()

    if (!editingId || !editTitle.trim()) {
      return
    }

    update.mutate(
      {
        id: editingId,
        patch: {
          title: editTitle.trim(),
          dueAt: fromDateTimeInput(editDueAt),
        },
      },
      { onSuccess: () => setEditingId(null) }
    )
  }

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="font-heading text-2xl font-semibold">Tasks</h1>
        <p className="text-sm text-muted-foreground">To-dos with an optional due date.</p>
      </header>

      <form onSubmit={submitCreate} className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="New task"
          aria-label="Task title"
          className="sm:flex-1"
          required
        />
        <Input
          type="datetime-local"
          value={dueAt}
          onChange={(event) => setDueAt(event.target.value)}
          aria-label="Due date"
          className="sm:w-56"
        />
        <Button type="submit" disabled={create.isPending}>
          Add task
        </Button>
      </form>

      {create.error ? <p className="text-sm text-destructive">{create.error.message}</p> : null}

      <div className="flex flex-col gap-2">
        {items.isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
        {items.error ? <p className="text-sm text-destructive">{items.error.message}</p> : null}
        {items.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks yet.</p>
        ) : null}

        {items.data?.map((item) => (
          <div key={item.id} className="flex items-start gap-3 rounded-lg border p-3">
            <Checkbox
              checked={item.completed}
              onCheckedChange={(checked) =>
                update.mutate({ id: item.id, patch: { completed: checked } })
              }
              aria-label="Mark task complete"
              className="mt-0.5"
            />

            {editingId === item.id ? (
              <form onSubmit={submitEdit} className="flex flex-1 flex-col gap-2 sm:flex-row">
                <Input
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  aria-label="Task title"
                  className="sm:flex-1"
                  required
                />
                <Input
                  type="datetime-local"
                  value={editDueAt}
                  onChange={(event) => setEditDueAt(event.target.value)}
                  aria-label="Due date"
                  className="sm:w-56"
                />
                <Button type="submit" size="sm" disabled={update.isPending}>
                  Save
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              </form>
            ) : (
              <div className="flex-1">
                <p className={item.completed ? "text-muted-foreground line-through" : undefined}>
                  {item.title}
                </p>
                {item.dueAt ? (
                  <p className="text-xs text-muted-foreground">Due {formatDateTime(item.dueAt)}</p>
                ) : null}
              </div>
            )}

            {editingId !== item.id ? (
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" onClick={() => startEdit(item)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(item.id)}>
                  Delete
                </Button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}
