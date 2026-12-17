import { Pause, Play, RotateCcw, X } from "lucide-react"

import { Frame, FramePanel } from "@/components/reui/frame"
import { Button } from "@/components/ui/button"
import { formatPomodoroTime, usePomodoro } from "@/lib/pomodoro"

export function PomodoroCard() {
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
