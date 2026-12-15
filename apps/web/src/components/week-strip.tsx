import { useState } from "react"
import { cn } from "cn"

import { useDaySelection } from "@/lib/day-selection"

const weekdayLetters = ["M", "T", "W", "T", "F", "S", "S"]
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

function dateValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

function currentDateValue(): string {
  return dateValue(new Date())
}

export function WeekStrip() {
  const { date, setDate } = useDaySelection()
  const [todayValue] = useState(currentDateValue)
  const selectedValue = date ?? todayValue
  const [year, month, day] = selectedValue.split("-").map(Number)
  const selectedDate = new Date(year, month - 1, day)
  const mondayOffset = (selectedDate.getDay() + 6) % 7

  const days = Array.from({ length: 7 }, (_, index) => {
    const current = new Date(year, month - 1, day - mondayOffset + index)

    return {
      value: dateValue(current),
      date: current,
      weekday: weekdayLetters[index],
    }
  })

  return (
    <div className="flex flex-1 items-center gap-1" role="group" aria-label="Days this week">
      {days.map((item) => {
        const isSelected = item.value === selectedValue
        const isToday = item.value === todayValue
        const isFuture = item.value > todayValue

        return (
          <button
            key={item.value}
            type="button"
            disabled={isFuture}
            aria-label={`${dateFormatter.format(item.date)}${isToday ? " (today)" : ""}`}
            aria-pressed={isSelected}
            aria-current={isSelected ? "date" : undefined}
            onClick={() => setDate(item.value)}
            className={cn(
              "flex h-11 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center rounded-xl transition-[color,background-color,transform] duration-150 ease-[var(--ease-out)] select-none active:scale-95 disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-none",
              isSelected ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
            )}
          >
            <span
              className={cn(
                "text-[0.65rem] leading-none font-medium",
                isSelected ? "text-primary-foreground/70" : "text-muted-foreground"
              )}
            >
              {item.weekday}
            </span>
            <span className="mt-1 text-sm leading-none font-semibold tabular-nums">
              {item.date.getDate()}
            </span>
          </button>
        )
      })}
    </div>
  )
}
