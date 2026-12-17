import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Check, Play, Trash2 } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { cn } from "cn"

import { Alert, AlertDescription } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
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
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { createTodo, deleteTodo, getDay, updateTodo, type TodoView } from "@/lib/api"
import { useDaySelection } from "@/lib/day-selection"
import { formatDayHeading } from "@/lib/day-v2"
import { usePomodoro } from "@/lib/pomodoro"

export const Route = createFileRoute("/app-v2/todo")({
  component: TodoPage,
})

function TodoPage() {
  const { date } = useDaySelection()
  const queryClient = useQueryClient()
  const pomodoro = usePomodoro()
  const editInputRef = useRef<HTMLInputElement>(null)

  const [newTitle, setNewTitle] = useState("")
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")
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
    mutationFn: ({ id, title }: { id: string; title: string }) => updateTodo(id, { title }),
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

  useEffect(() => {
    if (editingId) {
      editInputRef.current?.focus()
    }
  }, [editingId])

  function submitAdd(event: FormEvent) {
    event.preventDefault()
    const title = newTitle.trim()

    if (!title) {
      setFormError("Add a title for the todo.")
      return
    }

    setFormError(null)
    createMutation.mutate({ title })
  }

  function startEdit(todo: TodoView) {
    setEditingId(todo.id)
    setEditTitle(todo.title)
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
    editMutation.mutate({ id, title })
  }

  if (dayQuery.isPending) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-5" aria-busy="true">
        <Skeleton className="h-4 w-44" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-8 w-20 self-end" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-6 w-1/2" />
        </div>
        <p className="sr-only">Loading todos</p>
      </main>
    )
  }

  if (dayQuery.isError || !day) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-5">
        <Alert variant="destructive">
          <AlertDescription>
            We could not load your todos. Check your connection and try again.
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => dayQuery.refetch()}
        >
          Try again
        </Button>
      </main>
    )
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-5">
      <h1
        id="todo-heading"
        className="font-heading text-sm font-medium tracking-tight text-foreground/[0.5216]"
      >
        {formatDayHeading(day.date, day.date.slice(0, 4) !== day.today.slice(0, 4))}
      </h1>

      {day.isToday ? (
        <form className="flex flex-col gap-2" onSubmit={submitAdd}>
          <Textarea
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="Add a todo..."
            aria-label="New todo"
            rows={3}
            maxLength={500}
            className="min-h-20 resize-none"
          />
          {formError ? (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}
          <Button
            type="submit"
            size="sm"
            className="self-end"
            disabled={!newTitle.trim() || createMutation.isPending}
          >
            {createMutation.isPending ? "Adding..." : "Add todo"}
          </Button>
        </form>
      ) : null}

      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      {day.todos.length === 0 ? (
        <p className="text-sm text-foreground/[0.5216]">No todos for this day.</p>
      ) : (
        <ul className="flex flex-col">
          {day.todos.map((todo) => {
            const completed = Boolean(todo.completedAt)
            const pendingToggle =
              toggleMutation.isPending && toggleMutation.variables?.id === todo.id
            const isEditing = editingId === todo.id
            const canEdit = day.isToday
            const canFocus = Boolean(day.isToday && !completed)

            return (
              <li
                key={todo.id}
                className={cn("flex gap-2.5 py-1", isEditing ? "items-start" : "items-center")}
              >
                <Button
                  type="button"
                  size="icon-xs"
                  variant="outline"
                  className="shrink-0 rounded-md border-border/70 bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground"
                  aria-label={
                    completed ? `Mark ${todo.title} as not done` : `Complete ${todo.title}`
                  }
                  aria-pressed={completed}
                  disabled={!day.isToday || pendingToggle || isEditing}
                  onClick={() => {
                    setActionError(null)
                    toggleMutation.mutate({ id: todo.id, completed: !completed })
                  }}
                >
                  {completed ? (
                    <Check
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="size-3 text-foreground"
                    />
                  ) : null}
                </Button>

                {isEditing ? (
                  <form
                    className="flex min-w-0 flex-1 flex-col gap-2"
                    onSubmit={(event) => submitEdit(event, todo.id)}
                  >
                    <Input
                      ref={editInputRef}
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                      aria-label="Todo title"
                      maxLength={500}
                    />
                    {editError ? (
                      <Alert variant="destructive">
                        <AlertDescription>{editError}</AlertDescription>
                      </Alert>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={editMutation.isPending || !editTitle.trim()}
                      >
                        {editMutation.isPending ? "Saving..." : "Save"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingId(null)
                          setEditError(null)
                        }}
                      >
                        Cancel
                      </Button>
                      {canFocus ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          aria-label={`Start focus on ${todo.title}`}
                          disabled={pomodoro.timer?.todoId === todo.id && pomodoro.timer.running}
                          onClick={() => pomodoro.startFocus({ id: todo.id, title: todo.title })}
                        >
                          <Play aria-hidden="true" />
                          {pomodoro.timer?.todoId === todo.id ? "Focusing" : "Focus 25 min"}
                        </Button>
                      ) : null}
                      {canEdit ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          aria-label={`Delete ${todo.title}`}
                          onClick={() => {
                            setDeleteError(null)
                            setDeleteTarget(todo)
                          }}
                        >
                          <Trash2 aria-hidden="true" />
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  </form>
                ) : (
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    {canEdit ? (
                      <button
                        type="button"
                        className={cn(
                          "min-w-0 text-left text-sm font-medium break-words transition-colors hover:text-foreground/70 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                          completed ? "text-muted-foreground line-through" : "text-foreground"
                        )}
                        onClick={() => startEdit(todo)}
                      >
                        {todo.title}
                      </button>
                    ) : (
                      <p
                        className={cn(
                          "min-w-0 text-sm font-medium break-words",
                          completed && "text-muted-foreground line-through"
                        )}
                      >
                        {todo.title}
                      </p>
                    )}
                    {todo.missed ? <Badge variant="destructive-light">Missed</Badge> : null}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (deleteMutation.isPending) {
            return
          }
          if (!nextOpen) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete todo?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes “{deleteTarget?.title}” from this day. This can't be undone.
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
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete todo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
