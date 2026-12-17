import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Check, ListTodo, Pause, Pencil, Play, Plus, RotateCcw, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { cn } from "cn"

import { entityTone, PageHeader } from "@/components/app-ui"
import { Alert, AlertDescription } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { Frame, FramePanel } from "@/components/reui/frame"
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
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { createTodo, deleteTodo, getDay, updateTodo, type TodoView } from "@/lib/api"
import { useDaySelection } from "@/lib/day-selection"
import { formatPomodoroTime, usePomodoro } from "@/lib/pomodoro"

export const Route = createFileRoute("/app-v2/todo")({
  component: TodoPage,
})

function PomodoroCard() {
  const { timer, remainingMs, pause, resume, reset, cancel } = usePomodoro()

  if (!timer) {
    return null
  }

  const canStart = !timer.running && remainingMs > 0

  return (
    <Frame spacing="default" aria-label="Pomodoro timer">
      <FramePanel className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {timer.mode === "focus" ? "Focus" : "Break"}
            </span>
            <p className="text-sm font-medium break-words">{timer.todoTitle}</p>
          </div>
          <span className="shrink-0 font-heading text-2xl font-semibold tabular-nums">
            {formatPomodoroTime(remainingMs)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {timer.running ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Pause timer"
              onClick={pause}
            >
              <Pause aria-hidden="true" />
              Pause
            </Button>
          ) : canStart ? (
            <Button
              type="button"
              size="sm"
              aria-label={timer.mode === "focus" ? "Start focus" : "Start break"}
              onClick={resume}
            >
              <Play aria-hidden="true" />
              {timer.mode === "focus" ? "Start focus" : "Start break"}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" aria-label="Reset timer" onClick={reset}>
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
          <Button type="button" variant="ghost" size="sm" aria-label="Stop timer" onClick={cancel}>
            <X aria-hidden="true" />
            Stop
          </Button>
        </div>
      </FramePanel>
    </Frame>
  )
}

function TodoPage() {
  const { date, setDate } = useDaySelection()
  const queryClient = useQueryClient()
  const pomodoro = usePomodoro()
  const addInputRef = useRef<HTMLInputElement>(null)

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

  const dayQuery = useQuery({ queryKey: ["day", date], queryFn: () => getDay(date ?? undefined) })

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
    <main className="flex flex-1 flex-col gap-3 p-3">
      <PageHeader
        title="Todos"
        description={day && !day.isToday ? "Past Day, read only." : "Commitments for today."}
        icon={ListTodo}
        iconClassName={entityTone.todo.icon}
      />

      <PomodoroCard />

      {dayQuery.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Frame spacing="default">
            <FramePanel className="flex flex-col gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-2/3" />
            </FramePanel>
          </Frame>
          <Frame spacing="default">
            <FramePanel className="flex flex-col gap-3">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </FramePanel>
          </Frame>
          <p className="sr-only">Loading todos</p>
        </div>
      ) : dayQuery.isError || !day ? (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <AlertDescription>
              We could not load your todos. Check your connection and try again.
            </AlertDescription>
          </Alert>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => dayQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <>
          {day.isToday ? (
            <Frame spacing="default">
              <FramePanel>
                <form className="flex flex-col gap-3" onSubmit={submitAdd}>
                  <InputGroup>
                    <InputGroupInput
                      ref={addInputRef}
                      value={newTitle}
                      onChange={(event) => setNewTitle(event.target.value)}
                      placeholder="Add a todo..."
                      aria-label="New todo title"
                      maxLength={500}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="submit"
                        size="icon-sm"
                        aria-label="Add todo"
                        disabled={!newTitle.trim() || createMutation.isPending}
                      >
                        <Plus aria-hidden="true" />
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                  {noteOpen ? (
                    <Textarea
                      value={newNote}
                      onChange={(event) => setNewNote(event.target.value)}
                      rows={2}
                      placeholder="Note (optional)"
                      aria-label="New todo note"
                      maxLength={5000}
                    />
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-fit"
                    onClick={() => setNoteOpen((open) => !open)}
                  >
                    {noteOpen ? "Hide note" : "Add note"}
                  </Button>
                  {formError ? (
                    <Alert variant="destructive">
                      <AlertDescription>{formError}</AlertDescription>
                    </Alert>
                  ) : null}
                </form>
              </FramePanel>
            </Frame>
          ) : null}

          {actionError ? (
            <Alert variant="destructive">
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          ) : null}

          {todos.length === 0 ? (
            <Frame spacing="default">
              <FramePanel>
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Check />
                    </EmptyMedia>
                    <EmptyTitle>No todos for this day</EmptyTitle>
                    <EmptyDescription>
                      {day.isToday ? "Add one thing to finish today." : "This day has no todos."}
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    {day.isToday ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => addInputRef.current?.focus()}
                      >
                        Add a todo
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDate(null)}
                      >
                        Go to today
                      </Button>
                    )}
                  </EmptyContent>
                </Empty>
              </FramePanel>
            </Frame>
          ) : (
            <Frame spacing="default" stacked>
              {todos.map((todo) => {
                const completed = Boolean(todo.completedAt)
                const pendingToggle =
                  toggleMutation.isPending && toggleMutation.variables?.id === todo.id
                const isEditing = editingId === todo.id
                const canFocus = Boolean(day.isToday && !completed)

                return (
                  <FramePanel key={todo.id}>
                    <div className="flex items-start gap-3">
                      <Button
                        type="button"
                        size="icon-lg"
                        variant={completed ? "default" : "outline"}
                        className={completed ? entityTone.todo.solid : entityTone.todo.icon}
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
                          <Check aria-hidden="true" />
                        ) : todo.missed ? (
                          <X aria-hidden="true" />
                        ) : (
                          <Check aria-hidden="true" className="opacity-30" />
                        )}
                      </Button>

                      {isEditing ? (
                        <form
                          className="flex min-w-0 flex-1 flex-col gap-2"
                          onSubmit={(event) => submitEdit(event, todo.id)}
                        >
                          <Input
                            value={editTitle}
                            onChange={(event) => setEditTitle(event.target.value)}
                            aria-label="Todo title"
                            maxLength={500}
                          />
                          <Textarea
                            value={editNote}
                            onChange={(event) => setEditNote(event.target.value)}
                            rows={2}
                            placeholder="Note (optional)"
                            aria-label="Todo note"
                            maxLength={5000}
                          />
                          {editError ? (
                            <Alert variant="destructive">
                              <AlertDescription>{editError}</AlertDescription>
                            </Alert>
                          ) : null}
                          <div className="flex gap-2">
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
                            <Button
                              type="submit"
                              size="sm"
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
                                "text-sm leading-snug font-medium break-words",
                                completed && "text-muted-foreground line-through"
                              )}
                            >
                              {todo.title}
                            </p>
                            {todo.note ? (
                              <p className="text-xs break-words whitespace-pre-wrap text-muted-foreground">
                                {todo.note}
                              </p>
                            ) : null}
                            {todo.missed ? <Badge variant="destructive-light">Missed</Badge> : null}
                            {canFocus ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="mt-1 w-fit"
                                aria-label={`Start focus on ${todo.title}`}
                                disabled={
                                  pomodoro.timer?.todoId === todo.id && pomodoro.timer.running
                                }
                                onClick={() =>
                                  pomodoro.startFocus({ id: todo.id, title: todo.title })
                                }
                              >
                                <Play aria-hidden="true" />
                                {pomodoro.timer?.todoId === todo.id ? "Focusing" : "Focus 25 min"}
                              </Button>
                            ) : null}
                          </div>
                          {day.isToday ? (
                            <div className="flex shrink-0 flex-col items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Edit ${todo.title}`}
                                onClick={() => startEdit(todo)}
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                aria-label={`Delete ${todo.title}`}
                                onClick={() => {
                                  setDeleteError(null)
                                  setDeleteTarget(todo)
                                }}
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  </FramePanel>
                )
              })}
            </Frame>
          )}
        </>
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
