import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useDaySelection } from "@/lib/day-selection"
import { todayInTimeZone, useTimeZone } from "@/lib/timezone"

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

function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number)
  const shifted = new Date(Date.UTC(year, monthNumber - 1 + delta, 1))

  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}`
}

export function DayPicker() {
  const { date, setDate } = useDaySelection()
  const { timeZone } = useTimeZone()
  const [open, setOpen] = useState(false)
  const today = todayInTimeZone(timeZone)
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
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger render={<Button type="button" size="icon-lg" aria-label="Select a date" />}>
        <CalendarDays aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="Select a date">
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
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
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            disabled={month >= today.slice(0, 7)}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>

        <div className="grid grid-cols-7 text-center text-xs font-medium text-muted-foreground">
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
              <Button
                key={value}
                type="button"
                size="icon"
                variant={isSelected ? "default" : "ghost"}
                disabled={isFuture}
                aria-pressed={isSelected}
                aria-current={isToday ? "date" : undefined}
                aria-label={dayFormatter.format(new Date(`${value}T00:00:00Z`))}
                onClick={() => select(value)}
                className={cn(
                  "tabular-nums",
                  !isSelected && isToday && "ring-1 ring-border",
                  isFuture && "opacity-30"
                )}
              >
                {day}
              </Button>
            )
          })}
        </div>

        <div className="flex items-center justify-between border-t border-border pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => select(today)}>
            Today
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
