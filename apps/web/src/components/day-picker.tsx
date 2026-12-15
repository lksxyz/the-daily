import { Popover } from "@base-ui/react/popover"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { useDaySelection } from "@/lib/day-selection"

const weekdays = ["M", "T", "W", "T", "F", "S", "S"]

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function currentToday(): string {
  const now = new Date()

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, monthNumber - 1 + delta, 1))

  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}`
}

export function DayPicker() {
  const { date, setDate } = useDaySelection()
  const [open, setOpen] = useState(false)
  const [today] = useState(currentToday)
  const selected = date ?? today
  const [month, setMonth] = useState(() => selected.slice(0, 7))

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)

    if (nextOpen) {
      setMonth((date ?? today).slice(0, 7))
    }
  }

  function select(value: string) {
    setDate(value)
    setOpen(false)
  }

  const [year, monthNumber] = month.split("-").map(Number)
  const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7
  const dayCount = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const cells: (number | null)[] = Array.from({ length: firstWeekday }, () => null)

  for (let day = 1; day <= dayCount; day += 1) {
    cells.push(day)
  }

  while (cells.length % 7 !== 0) {
    cells.push(null)
  }

  const monthLabel = monthFormatter.format(new Date(`${month}-01T00:00:00Z`))

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        aria-label="Select a date"
        className="inline-flex size-11 touch-manipulation items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform duration-150 ease-[var(--ease-out)] select-none hover:bg-primary/80 focus-visible:ring-3 focus-visible:ring-primary/50 focus-visible:outline-none active:scale-95 motion-reduce:transition-none"
      >
        <CalendarDays aria-hidden="true" className="size-6" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="end" collisionPadding={12}>
          <Popover.Popup
            aria-label="Select a date"
            className="w-[19rem] origin-[var(--transform-origin)] rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-lg outline-none transition-[scale,opacity] duration-150 ease-[var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <div className="flex items-center justify-between pb-2">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous month"
                onClick={() => setMonth(shiftMonth(month, -1))}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <p className="text-sm font-medium" aria-live="polite">
                {monthLabel}
              </p>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next month"
                disabled={month >= today.slice(0, 7)}
                onClick={() => setMonth(shiftMonth(month, 1))}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            <div className="grid grid-cols-7 pb-1 text-center text-[0.65rem] font-medium text-muted-foreground">
              {weekdays.map((weekday, index) => (
                <span key={index}>{weekday}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {cells.map((day, index) => {
                if (day === null) {
                  return <span key={`empty-${index}`} />
                }

                const value = `${month}-${pad(day)}`
                const isSelected = value === selected
                const isToday = value === today
                const isFuture = value > today

                return (
                  <button
                    key={value}
                    type="button"
                    disabled={isFuture}
                    aria-pressed={isSelected}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={dayFormatter.format(new Date(`${value}T00:00:00Z`))}
                    onClick={() => select(value)}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors duration-150 ease-[var(--ease-out)] select-none",
                      isSelected
                        ? "bg-primary font-medium text-primary-foreground"
                        : "hover:bg-muted active:bg-muted",
                      !isSelected && isToday && "ring-1 ring-border",
                      isFuture && "pointer-events-none opacity-30"
                    )}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
              <Button variant="ghost" size="sm" onClick={() => select(today)}>
                Today
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
