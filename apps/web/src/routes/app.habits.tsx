import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import type { FormEvent } from "react"
import { useState } from "react"

import type { Item } from "@the-daily/shared/items"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createItem, listItems, removeItem, setCheckin, updateItem } from "@/lib/api"
import { recentDays, streakLength } from "@/lib/dates"

export const Route = createFileRoute("/app/habits")({
  component: HabitsPage,
})

function HabitsPage() {
  const queryClient = useQueryClient()
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["items", "habit"] })
  }
  const items = useQuery({
    queryKey: ["items", "habit"],
    queryFn: () => listItems("habit"),
  })
  const create = useMutation({
    mutationFn: (title: string) => createItem({ kind: "habit", title }),
    onSuccess: invalidate,
  })
  const update = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => updateItem(id, { title }),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: removeItem,
    onSuccess: invalidate,
  })
  const toggle = useMutation({
    mutationFn: ({ id, day, checked }: { id: string; day: string; checked: boolean }) =>
      setCheckin(id, day, checked),
    onSuccess: invalidate,
  })

  const days = recentDays(7)
  const [title, setTitle] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")

  function submitCreate(event: FormEvent) {
    event.preventDefault()

    if (!title.trim()) {
      return
    }

    create.mutate(title.trim(), { onSuccess: () => setTitle("") })
  }

  function startEdit(item: Item) {
    setEditingId(item.id)
    setEditTitle(item.title)
  }

  function submitEdit(event: FormEvent) {
    event.preventDefault()

    if (!editingId || !editTitle.trim()) {
      return
    }

    update.mutate(
      { id: editingId, title: editTitle.trim() },
      { onSuccess: () => setEditingId(null) }
    )
  }

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="font-heading text-2xl font-semibold">Habits</h1>
        <p className="text-sm text-muted-foreground">Daily check-ins and a running streak.</p>
      </header>

      <form onSubmit={submitCreate} className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="New habit"
          aria-label="Habit title"
          className="sm:flex-1"
          required
        />
        <Button type="submit" disabled={create.isPending}>
          Add habit
        </Button>
      </form>

      {create.error ? <p className="text-sm text-destructive">{create.error.message}</p> : null}

      <div className="flex flex-col gap-2">
        {items.isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
        {items.error ? <p className="text-sm text-destructive">{items.error.message}</p> : null}
        {items.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No habits yet.</p>
        ) : null}

        {items.data?.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center"
          >
            {editingId === item.id ? (
              <form onSubmit={submitEdit} className="flex flex-1 flex-col gap-2 sm:flex-row">
                <Input
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  aria-label="Habit title"
                  className="sm:flex-1"
                  required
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
                <p>{item.title}</p>
                <p className="text-xs text-muted-foreground">
                  {streakLength(item.checkins ?? [])} day streak
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1">
              {days.map((day) => {
                const checked = item.checkins?.includes(day.key) ?? false

                return (
                  <Button
                    key={day.key}
                    size="icon-sm"
                    variant={checked ? "default" : "outline"}
                    aria-label={`${day.key}${checked ? " checked" : ""}`}
                    aria-pressed={checked}
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ id: item.id, day: day.key, checked: !checked })}
                    className={day.isToday ? "ring-1 ring-ring" : undefined}
                  >
                    {day.label}
                  </Button>
                )
              })}
            </div>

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
