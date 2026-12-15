import { Dialog } from "@base-ui/react/dialog"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Check, Pause, Pencil, Play, Plus, RotateCcw, Trash2, X } from "lucide-react"
import { useEffect, useState, type FormEvent } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { createTodo, deleteTodo, getDay, updateTodo, type TodoView } from "@/lib/api"
import { useDaySelection } from "@/lib/day-selection"
import { formatPomodoroTime, usePomodoro } from "@/lib/pomodoro"

export const Route = createFileRoute("/app/todo")({
  component: TodoPage,
})

const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

function PomodoroCard() {
  const { timer, remainingMs, pause, resume, reset, cancel } = usePomodoro()

  if (!timer) {
    return null
  }

  const canStart = !timer.running && remainingMs > 0

  return (
    <section
      aria-label="Pomodoro timer"
      className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {timer.mode === "focus" ? "Focus" : "Break"}
          </span>
          <p className="text-sm font-medium break-words">{timer.todoTitle}</p>
        </div>
        <span className="font-heading shrink-0 text-3xl font-semibold tabular-nums">
          {formatPomodoroTime(remainingMs)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {timer.running ? (
          <Button
            type="button"
            variant="outline"
            className="h-10 gap-1.5"
            aria-label="Pause timer"
            onClick={pause}
          >
            <Pause aria-hidden="true" className="size-4" />
            Pause
          </Button>
        ) : canStart ? (
          <Button
            type="button"
            className="h-10 gap-1.5"
            aria-label={timer.mode === "focus" ? "Start focus" : "Start break"}
            onClick={resume}
          >
            <Play aria-hidden="true" className="size-4" />
            {timer.mode === "focus" ? "Start focus" : "Start break"}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="h-10 gap-1.5"
          aria-label="Reset timer"
          onClick={reset}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Reset
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-10 gap-1.5 text-muted-foreground"
          aria-label="Stop timer"
          onClick={cancel}
        >
          <X aria-hidden="true" className="size-4" />
          Stop
        </Button>
      </div>
    </section>
  )
}

function TodoPage() {
  const { date } = useDaySelection()
  const queryClient = useQueryClient()
  const pomodoro = usePomodoro()

  const [newTitle, setNewTitle] = useState("")
  const [newNote, setNewNote] = useState("")
  const [noteOpen, setNoteOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [editNote, setEditNote] = useState("")
  const [editError, setEditError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TodoView | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const dayQuery = useQuery({
    queryKey: ["day", date],
    queryFn: () => getDay(date ?? undefined),
  })

  const createMutation = useMutation({
    mutationFn: createTodo,
    onSuccess: () => {
      setNewTitle("")
      setNewNote("")
      setNoteOpen(false)
      setFormError(null)
      queryClient.invalidateQueries({ queryKey: ["day"] })
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Todo could not be added.")
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      updateTodo(id, { completed }),
    onSuccess: (_updated, variables) => {
      if (variables.completed) {
        pomodoro.stopForTodo(variables.id)
      }

      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ["day"] })
    },
    onError: (error) => {
      setActionError(error instanceof Error ? error.message : "Todo could not be updated.")
    },
  })

  const editMutation = useMutation({
    mutationFn: ({ id, title, note }: { id: string; title: string; note: string | null }) =>
      updateTodo(id, { title, note }),
    onSuccess: (updated, variables) => {
      pomodoro.renameTodo(variables.id, updated.title)
      setEditingId(null)
      setEditError(null)
      queryClient.invalidateQueries({ queryKey: ["day"] })
    },
    onError: (error) => {
      setEditError(error instanceof Error ? error.message : "Todo could not be saved.")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTodo(id),
    onSuccess: (_result, id) => {
      pomodoro.stopForTodo(id)
      setDeleteTarget(null)
      setDeleteError(null)
      queryClient.invalidateQueries({ queryKey: ["day"] })
    },
    onError: (error) => {
      setDeleteError(error instanceof Error ? error.message : "Todo could not be deleted.")
    },
  })

  const day = dayQuery.data
  const timerTodoId = pomodoro.timer?.todoId ?? null
  const stopForTodo = pomodoro.stopForTodo

  useEffect(() => {
    if (!day?.isToday || !timerTodoId) {
      return
    }

    const linked = day.todos.find((todo) => todo.id === timerTodoId)

    if (!linked || linked.completedAt) {
      stopForTodo(timerTodoId)
    }
  }, [day, timerTodoId, stopForTodo])

  function submitAdd(event: FormEvent) {
    event.preventDefault()
    const title = newTitle.trim()

    if (!title) {
      setFormError("Add a title for the todo.")
      return
    }

    setFormError(null)
    createMutation.mutate({ title, note: newNote.trim() || null })
  }

  function startEdit(todo: TodoView) {
    setEditingId(todo.id)
    setEditTitle(todo.title)
    setEditNote(todo.note ?? "")
    setEditError(null)
  }

  function submitEdit(event: FormEvent, id: string) {
    event.preventDefault()
    const title = editTitle.trim()

    if (!title) {
      setEditError("Add a title for the todo.")
      return
    }

    setEditError(null)
    editMutation.mutate({ id, title, note: editNote.trim() || null })
  }

  const todos = day
    ? [
        ...day.todos.filter((todo) => !todo.completedAt),
        ...day.todos.filter((todo) => todo.completedAt),
      ]
    : []

  return (
    <>
      <main className="flex flex-1 flex-col gap-4 p-4">
        <header className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">Todo</h1>
          <p className="text-sm text-muted-foreground">
            {day && !day.isToday ? "Past Day · read only" : "Commitments for today."}
          </p>
        </header>

        <PomodoroCard />

        {dayQuery.isPending ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <div className="h-[7.5rem] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
            <div className="h-[5.5rem] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />
            <p className="sr-only">Loading todos</p>
          </div>
        ) : dayQuery.isError || !day ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground" role="alert">
              We could not load your todos. Check your connection and try again.
            </p>
            <Button variant="outline" className="self-start" onClick={() => dayQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            {day.isToday ? (
              <form
                className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
                onSubmit={submitAdd}
              >
                <div className="flex items-center gap-2">
                  <input
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    placeholder="Add a todo..."
                    aria-label="New todo title"
                    maxLength={500}
                    className={inputClass}
                  />
                  <Button
                    type="submit"
                    size="icon-lg"
                    aria-label="Add todo"
                    className="size-11 shrink-0 rounded-full"
                    disabled={!newTitle.trim() || createMutation.isPending}
                  >
                    <Plus aria-hidden="true" className="size-5" />
                  </Button>
                </div>
                {noteOpen ? (
                  <textarea
                    value={newNote}
                    onChange={(event) => setNewNote(event.target.value)}
                    rows={2}
                    placeholder="Note (optional)"
                    aria-label="New todo note"
                    maxLength={5000}
                    className="min-h-20 w-full resize-none rounded-xl border border-input bg-background p-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => setNoteOpen((open) => !open)}
                  className="w-fit touch-manipulation rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {noteOpen ? "Hide note" : "+ Note"}
                </button>
                {formError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {formError}
                  </p>
                ) : null}
              </form>
            ) : null}

            {actionError ? (
              <p role="alert" className="text-sm text-destructive">
                {actionError}
              </p>
            ) : null}

            {todos.length === 0 ? (
              <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
                No todos for this day.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {todos.map((todo) => {
                  const completed = Boolean(todo.completedAt)
                  const pendingToggle =
                    toggleMutation.isPending && toggleMutation.variables?.id === todo.id
                  const isEditing = editingId === todo.id
                  const canFocus = Boolean(day.isToday && !completed)

                  return (
                    <li
                      key={todo.id}
                      className="flex items-start gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
                    >
                      <button
                        type="button"
                        aria-label={
                          completed ? `Mark ${todo.title} as not done` : `Complete ${todo.title}`
                        }
                        aria-pressed={completed}
                        disabled={!day.isToday || pendingToggle || isEditing}
                        onClick={() => {
                          setActionError(null)
                          toggleMutation.mutate({ id: todo.id, completed: !completed })
                        }}
                        className={cn(
                          "flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-full border-2 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] select-none active:scale-90 disabled:opacity-60 motion-reduce:transition-none",
                          completed
                            ? "border-primary bg-primary text-primary-foreground"
                            : todo.missed
                              ? "border-destructive/40 bg-destructive/5 text-destructive"
                              : "border-primary/50 bg-background text-primary"
                        )}
                      >
                        {completed ? (
                          <Check aria-hidden="true" className="size-6" />
                        ) : todo.missed ? (
                          <X aria-hidden="true" className="size-5" />
                        ) : (
                          <Check aria-hidden="true" className="size-6 opacity-25" />
                        )}
                      </button>

                      {isEditing ? (
                        <form
                          className="flex min-w-0 flex-1 flex-col gap-2"
                          onSubmit={(event) => submitEdit(event, todo.id)}
                        >
                          <input
                            value={editTitle}
                            onChange={(event) => setEditTitle(event.target.value)}
                            aria-label="Todo title"
                            maxLength={500}
                            className={inputClass}
                          />
                          <textarea
                            value={editNote}
                            onChange={(event) => setEditNote(event.target.value)}
                            rows={2}
                            placeholder="Note (optional)"
                            aria-label="Todo note"
                            maxLength={5000}
                            className="min-h-20 w-full resize-none rounded-xl border border-input bg-background p-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                          />
                          {editError ? (
                            <p role="alert" className="text-sm text-destructive">
                              {editError}
                            </p>
                          ) : null}
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-9 flex-1"
                              onClick={() => {
                                setEditingId(null)
                                setEditError(null)
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              size="sm"
                              className="h-9 flex-1"
                              disabled={editMutation.isPending || !editTitle.trim()}
                            >
                              {editMutation.isPending ? "Saving..." : "Save"}
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <p
                              className={cn(
                                "text-base leading-snug font-medium break-words",
                                completed && "text-muted-foreground line-through"
                              )}
                            >
                              {todo.title}
                            </p>
                            {todo.note ? (
                              <p className="text-sm break-words whitespace-pre-wrap text-muted-foreground">
                                {todo.note}
                              </p>
                            ) : null}
                            {todo.missed ? (
                              <span className="text-xs font-medium text-destructive">Missed</span>
                            ) : null}
                            {canFocus ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="mt-1.5 h-9 w-fit gap-1.5"
                                aria-label={`Start focus on ${todo.title}`}
                                disabled={
                                  pomodoro.timer?.todoId === todo.id && pomodoro.timer.running
                                }
                                onClick={() =>
                                  pomodoro.startFocus({ id: todo.id, title: todo.title })
                                }
                              >
                                <Play aria-hidden="true" className="size-3.5" />
                                {pomodoro.timer?.todoId === todo.id ? "Focusing" : "Focus 25 min"}
                              </Button>
                            ) : null}
                          </div>
                          {day.isToday ? (
                            <div className="flex shrink-0 flex-col items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${todo.title}`}
                                className="size-9"
                                onClick={() => startEdit(todo)}
                              >
                                <Pencil aria-hidden="true" className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${todo.title}`}
                                className="size-9 text-destructive hover:text-destructive"
                                onClick={() => {
                                  setDeleteError(null)
                                  setDeleteTarget(todo)
                                }}
                              >
                                <Trash2 aria-hidden="true" className="size-4" />
                              </Button>
                            </div>
                          ) : null}
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </main>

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
                Delete todo?
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-base text-muted-foreground">
                This removes “{deleteTarget?.title}” from this day. This can&apos;t be undone.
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
                  {deleteMutation.isPending ? "Deleting..." : "Delete todo"}
                </Button>
              </div>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
