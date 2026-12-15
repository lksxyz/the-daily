import { useQueryClient } from "@tanstack/react-query"
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { getDay, updateTodo } from "@/lib/api"

const FOCUS_MS = 25 * 60 * 1000
const BREAK_MS = 5 * 60 * 1000
const STORAGE_KEY = "the-daily:pomodoro"

type PomodoroMode = "focus" | "break"

export type PomodoroTimer = {
  todoId: string
  todoTitle: string
  mode: PomodoroMode
  running: boolean
  endsAt: number | null
  remainingMs: number
}

type PomodoroAlert =
  | { kind: "focus-done"; todoId: string; todoTitle: string }
  | { kind: "break-done" }

type PomodoroContextValue = {
  timer: PomodoroTimer | null
  remainingMs: number
  startFocus: (todo: { id: string; title: string }) => void
  pause: () => void
  resume: () => void
  reset: () => void
  cancel: () => void
  stopForTodo: (todoId: string) => void
  renameTodo: (todoId: string, title: string) => void
}

type StoredPomodoro = {
  v: 1
  timer: PomodoroTimer
  alert: PomodoroAlert | null
}

const PomodoroContext = createContext<PomodoroContextValue | null>(null)

let audioContext: AudioContext | null = null

function currentTime(): number {
  return Date.now()
}

function isStoredTimer(value: unknown): value is PomodoroTimer {
  if (!value || typeof value !== "object") {
    return false
  }

  const timer = value as Record<string, unknown>

  return (
    typeof timer.todoId === "string" &&
    typeof timer.todoTitle === "string" &&
    (timer.mode === "focus" || timer.mode === "break") &&
    typeof timer.running === "boolean" &&
    (timer.endsAt === null ||
      (typeof timer.endsAt === "number" && Number.isFinite(timer.endsAt))) &&
    typeof timer.remainingMs === "number" &&
    Number.isFinite(timer.remainingMs)
  )
}

function isStoredAlert(value: unknown): value is PomodoroAlert {
  if (!value || typeof value !== "object") {
    return false
  }

  const alert = value as Record<string, unknown>

  if (alert.kind === "break-done") {
    return true
  }

  return (
    alert.kind === "focus-done" &&
    typeof alert.todoId === "string" &&
    typeof alert.todoTitle === "string"
  )
}

function restorePomodoro(): { timer: PomodoroTimer | null; alert: PomodoroAlert | null } {
  if (typeof window === "undefined") {
    return { timer: null, alert: null }
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return { timer: null, alert: null }
    }

    const parsed: unknown = JSON.parse(raw)

    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid stored timer")
    }

    const stored = parsed as Partial<StoredPomodoro>

    if (stored.v !== 1 || !isStoredTimer(stored.timer)) {
      throw new Error("Invalid stored timer")
    }

    const timer = stored.timer
    const storedAlert = isStoredAlert(stored.alert) ? stored.alert : null

    if (!timer.running) {
      const remaining = Math.min(
        Math.max(0, timer.remainingMs),
        timer.mode === "focus" ? FOCUS_MS : BREAK_MS
      )

      if (timer.mode === "focus" && remaining === 0 && !storedAlert) {
        return {
          timer: { ...timer, running: false, endsAt: null, remainingMs: 0 },
          alert: { kind: "focus-done", todoId: timer.todoId, todoTitle: timer.todoTitle },
        }
      }

      return {
        timer: { ...timer, running: false, endsAt: null, remainingMs: remaining },
        alert:
          storedAlert?.kind === "focus-done" && storedAlert.todoId !== timer.todoId
            ? null
            : storedAlert,
      }
    }

    if (timer.endsAt === null) {
      throw new Error("Invalid stored timer")
    }

    if (timer.endsAt > currentTime()) {
      return {
        timer: {
          ...timer,
          running: true,
          endsAt: timer.endsAt,
          remainingMs: Math.max(0, timer.endsAt - currentTime()),
        },
        alert: null,
      }
    }

    if (timer.mode === "focus") {
      return {
        timer: { ...timer, running: false, endsAt: null, remainingMs: 0 },
        alert: { kind: "focus-done", todoId: timer.todoId, todoTitle: timer.todoTitle },
      }
    }

    return {
      timer: { ...timer, mode: "focus", running: false, endsAt: null, remainingMs: FOCUS_MS },
      alert: { kind: "break-done" },
    }
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      return { timer: null, alert: null }
    }

    return { timer: null, alert: null }
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null
  }

  if (!audioContext) {
    try {
      audioContext = new AudioContext()
    } catch {
      return null
    }
  }

  return audioContext
}

function unlockAudio() {
  const context = getAudioContext()

  if (context?.state === "suspended") {
    void context.resume()
  }
}

function playChime() {
  const context = getAudioContext()

  if (!context) {
    return
  }

  if (context.state === "suspended") {
    void context.resume()
  }

  const start = context.currentTime

  for (const [index, frequency] of [880, 1320].entries()) {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const at = start + index * 0.18

    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(at)
    oscillator.stop(at + 0.18)
  }
}

function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [restored] = useState(restorePomodoro)
  const [timer, setTimer] = useState<PomodoroTimer | null>(restored.timer)
  const [alert, setAlert] = useState<PomodoroAlert | null>(restored.alert)
  const [now, setNow] = useState(currentTime)
  const [marking, setMarking] = useState(false)
  const [alertError, setAlertError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") {
      return
    }

    if (!timer) {
      window.localStorage.removeItem(STORAGE_KEY)
      return
    }

    const stored: StoredPomodoro = { v: 1, timer, alert }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  }, [timer, alert])

  useEffect(() => {
    const todoId = restored.timer?.todoId

    if (!todoId) {
      return
    }

    let cancelled = false

    queryClient
      .fetchQuery({ queryKey: ["day", null], queryFn: () => getDay() })
      .then((day) => {
        if (cancelled) {
          return
        }

        const linked = day.todos.find((todo) => todo.id === todoId)

        if (!linked || linked.completedAt) {
          setTimer((current) => (current?.todoId === todoId ? null : current))
          setAlert((current) =>
            current?.kind === "focus-done" && current.todoId === todoId ? null : current
          )
        }
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [queryClient, restored])

  useEffect(() => {
    if (!timer?.running || timer.endsAt === null) {
      return
    }

    const endsAt = timer.endsAt
    const active = timer

    function tick() {
      const left = endsAt - currentTime()

      if (left > 0) {
        setNow(currentTime())
        return
      }

      if (active.mode === "focus") {
        setTimer({ ...active, running: false, endsAt: null, remainingMs: 0 })
        setAlert({ kind: "focus-done", todoId: active.todoId, todoTitle: active.todoTitle })
      } else {
        setTimer({ ...active, mode: "focus", running: false, endsAt: null, remainingMs: FOCUS_MS })
        setAlert({ kind: "break-done" })
      }

      setAlertError(null)
      playChime()
    }

    tick()
    const interval = setInterval(tick, 250)

    return () => clearInterval(interval)
  }, [timer])

  const remainingMs = timer
    ? timer.running && timer.endsAt !== null
      ? Math.max(0, timer.endsAt - now)
      : timer.remainingMs
    : 0

  function startFocus(todo: { id: string; title: string }) {
    unlockAudio()
    setAlert(null)
    setAlertError(null)
    const timestamp = currentTime()
    setNow(timestamp)
    setTimer({
      todoId: todo.id,
      todoTitle: todo.title,
      mode: "focus",
      running: true,
      endsAt: timestamp + FOCUS_MS,
      remainingMs: FOCUS_MS,
    })
  }

  function pause() {
    if (!timer || !timer.running) {
      return
    }

    const left =
      timer.endsAt === null ? timer.remainingMs : Math.max(0, timer.endsAt - currentTime())
    setTimer({ ...timer, running: false, endsAt: null, remainingMs: left })
  }

  function resume() {
    if (!timer || timer.running || timer.remainingMs <= 0) {
      return
    }

    unlockAudio()
    setAlert(null)
    setAlertError(null)
    const timestamp = currentTime()
    setNow(timestamp)
    setTimer({ ...timer, running: true, endsAt: timestamp + timer.remainingMs })
  }

  function reset() {
    setAlert(null)
    setAlertError(null)
    setTimer((current) => {
      if (!current) {
        return current
      }

      return {
        ...current,
        running: false,
        endsAt: null,
        remainingMs: current.mode === "focus" ? FOCUS_MS : BREAK_MS,
      }
    })
  }

  function cancel() {
    setTimer(null)
    setAlert(null)
    setAlertError(null)
  }

  const stopForTodo = useCallback((todoId: string) => {
    setTimer((current) => (current?.todoId === todoId ? null : current))
    setAlert((current) =>
      current?.kind === "focus-done" && current.todoId === todoId ? null : current
    )
  }, [])

  function renameTodo(todoId: string, title: string) {
    setTimer((current) => (current?.todoId === todoId ? { ...current, todoTitle: title } : current))
    setAlert((current) =>
      current?.kind === "focus-done" && current.todoId === todoId
        ? { ...current, todoTitle: title }
        : current
    )
  }

  function startBreak() {
    if (!timer) {
      setAlert(null)
      return
    }

    unlockAudio()
    const timestamp = currentTime()
    setNow(timestamp)
    setTimer({
      ...timer,
      mode: "break",
      running: true,
      endsAt: timestamp + BREAK_MS,
      remainingMs: BREAK_MS,
    })
    setAlert(null)
    setAlertError(null)
  }

  function skipFocusDone() {
    setTimer(null)
    setAlert(null)
    setAlertError(null)
  }

  async function markDoneFromAlert() {
    if (!alert || alert.kind !== "focus-done") {
      return
    }

    setMarking(true)
    setAlertError(null)

    try {
      await updateTodo(alert.todoId, { completed: true })
      await queryClient.invalidateQueries({ queryKey: ["day"] })
      setTimer(null)
      setAlert(null)
    } catch (error) {
      setAlertError(error instanceof Error ? error.message : "Todo could not be marked done.")
    } finally {
      setMarking(false)
    }
  }

  return (
    <PomodoroContext.Provider
      value={{
        timer,
        remainingMs,
        startFocus,
        pause,
        resume,
        reset,
        cancel,
        stopForTodo,
        renameTodo,
      }}
    >
      {children}
      {alert ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)_+_5rem)] z-40 mx-auto w-full max-w-screen-sm px-4">
          <div
            role="alert"
            aria-live="assertive"
            className="pointer-events-auto flex flex-col gap-3 rounded-2xl bg-primary p-4 text-primary-foreground shadow-xl"
          >
            {alert.kind === "focus-done" ? (
              <>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold">Focus complete</p>
                  <p className="text-sm break-words text-primary-foreground/80">
                    {alert.todoTitle}
                  </p>
                </div>
                {alertError ? (
                  <p className="text-sm text-destructive" role="alert">
                    {alertError}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="h-10 bg-primary-foreground text-primary hover:bg-primary-foreground/90"
                    onClick={startBreak}
                  >
                    Start 5-min break
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-10 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                    onClick={skipFocusDone}
                  >
                    Skip
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-10 border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                    disabled={marking}
                    onClick={markDoneFromAlert}
                  >
                    {marking ? "Saving..." : "Mark done"}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold">Break&apos;s over</p>
                  <p className="text-sm text-primary-foreground/80">Ready for the next focus.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="h-10 bg-primary-foreground text-primary hover:bg-primary-foreground/90"
                    onClick={() => setAlert(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </PomodoroContext.Provider>
  )
}

export function usePomodoro(): PomodoroContextValue {
  const value = useContext(PomodoroContext)

  if (!value) {
    throw new Error("usePomodoro must be used inside PomodoroProvider")
  }

  return value
}

export function formatPomodoroTime(ms: number): string {
  return formatClock(ms)
}
