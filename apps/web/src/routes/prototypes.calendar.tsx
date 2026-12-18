import { createFileRoute } from "@tanstack/react-router"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { V2AnnouncementBar } from "@/components/v2-announcement-bar"

export const Route = createFileRoute("/prototypes/calendar")({
  component: CalendarPrototype,
})

const PICKER_CSS = `
.proto-picker {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(10, 10, 10, 0.82);
  -webkit-backdrop-filter: blur(12px) saturate(1.4);
  backdrop-filter: blur(12px) saturate(1.4);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.08) inset,
    0 8px 24px rgba(0, 0, 0, 0.24),
    0 2px 6px rgba(0, 0, 0, 0.12);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  line-height: 1;
  -webkit-font-smoothing: antialiased;
  user-select: none;
  -webkit-user-select: none;
}

.proto-picker-highlight {
  position: absolute;
  top: 4px;
  left: 0;
  height: 28px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
}

.proto-picker[data-ready] .proto-picker-highlight {
  transition:
    transform 250ms cubic-bezier(0.23, 1, 0.32, 1),
    width 250ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (prefers-reduced-motion: reduce) {
  .proto-picker[data-ready] .proto-picker-highlight { transition: none; }
}

.proto-picker-item {
  position: relative;
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: rgba(255, 255, 255, 0.55);
  font: inherit;
  cursor: pointer;
  transition:
    color 150ms ease-out,
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (hover: hover) and (pointer: fine) {
  .proto-picker-item:hover {
    color: rgba(255, 255, 255, 0.85);
  }
}

.proto-picker-item:active {
  transform: scale(0.97);
}

.proto-picker-item:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.4);
  outline-offset: 2px;
}

.proto-picker-item[data-active] {
  color: #fff;
}

.proto-picker-divider {
  width: 1px;
  height: 16px;
  margin: 0 4px;
  background: rgba(255, 255, 255, 0.12);
}

.proto-picker-replay {
  padding: 0 10px;
  font-size: 14px;
}

.proto-picker[data-position="top"] {
  bottom: auto;
  top: 24px;
}
`

const weekdays = ["S", "M", "T", "W", "T", "F", "S"]
const monthShortFormatter = new Intl.DateTimeFormat("en-GB", { month: "short" })
const monthYearFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
})
const headingFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
})
const headingWithYearFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})
const fullDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

function toDateValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

const PROTOTYPE_TODAY = toDateValue(new Date())

function parseDateValue(value: string): Date {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function startOfMonthValue(value: string): string {
  const [year, month] = value.split("-").map(Number)
  return `${year}-${pad2(month)}-01`
}

function shiftMonth(value: string, delta: number): string {
  const [year, month] = value.split("-").map(Number)
  return toDateValue(new Date(year, month - 1 + delta, 1))
}

function formatHeading(value: string, todayValue: string): string {
  const date = parseDateValue(value)
  return value.slice(0, 4) === todayValue.slice(0, 4)
    ? headingFormatter.format(date)
    : headingWithYearFormatter.format(date)
}

function journalFor(selectedValue: string, todayValue: string) {
  const isToday = selectedValue === todayValue

  return {
    lines: [
      {
        label: isToday ? "Today I want to" : "I planned to",
        text: "send birthday card, prepare dinner, and organize photos",
      },
      {
        label: isToday ? "Habits to check off:" : "Habits I planned to check off:",
        text: "lights out by 23:00, morning walk, journal 3 lines, drink 2L water, and read 20 pages",
      },
      {
        label: isToday ? "Events on the calendar:" : "Events I planned to make it to:",
        text: "workshop: pricing and yoga class",
      },
    ],
    done: 2,
    total: 12,
  }
}

function JournalBody({
  selectedValue,
  todayValue,
  dateLabel,
  beforeLines,
  bottomPadding,
  sidebar,
}: {
  selectedValue: string
  todayValue: string
  dateLabel: ReactNode
  beforeLines?: ReactNode
  bottomPadding: string
  sidebar?: ReactNode
}) {
  const journal = journalFor(selectedValue, todayValue)
  const content = (
    <main className={cn("flex flex-1 flex-col gap-4 p-3 pt-20", bottomPadding)}>
      <section className="flex flex-col gap-2">
        {dateLabel}
        {beforeLines}
        <div className="flex flex-col gap-3">
          {journal.lines.map((line) => (
            <p
              key={line.label}
              className="font-heading text-3xl leading-tight font-normal tracking-[-0.48px] break-words text-pretty"
            >
              <span className="text-foreground/[0.5216]">{line.label} </span>
              <span className="font-semibold text-foreground">{line.text}</span>
            </p>
          ))}
        </div>
      </section>
      <footer className="text-xs text-foreground/[0.5216] tabular-nums">
        {journal.done} of {journal.total} done
      </footer>
    </main>
  )

  if (sidebar) {
    return (
      <div className="flex min-h-svh w-full flex-col bg-muted/30">
        <V2AnnouncementBar />
        <div className="flex min-h-0 flex-1">
          {sidebar}
          <div className="flex min-h-0 min-w-0 flex-1 justify-center">
            <div className="flex min-h-0 w-full max-w-screen-sm flex-1 flex-col bg-background">
              {content}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-svh flex-col bg-muted/30">
      <V2AnnouncementBar />
      <div className="mx-auto flex min-h-0 w-full max-w-screen-sm flex-1 flex-col bg-background">
        {content}
      </div>
    </div>
  )
}

function PlainDateHeading({ value, todayValue }: { value: string; todayValue: string }) {
  return (
    <h1 className="font-heading text-sm font-medium tracking-tight text-foreground/[0.5216]">
      {formatHeading(value, todayValue)}
    </h1>
  )
}

function WeekCalendar({
  selectedValue,
  todayValue,
  onSelect,
}: {
  selectedValue: string
  todayValue: string
  onSelect: (value: string) => void
}) {
  const todayDate = parseDateValue(todayValue)
  const weekStart = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate() - todayDate.getDay()
  )
  const days = weekdays.map((weekday, index) => {
    const date = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + index
    )

    return {
      weekday,
      date,
      value: toDateValue(date),
    }
  })

  return (
    <div className="flex min-w-0 items-stretch gap-1" role="group" aria-label="This week">
      {days.map((item) => {
        const isToday = item.value === todayValue
        const isFuture = item.value > todayValue
        const isSelected = item.value === selectedValue

        return (
          <button
            key={item.value}
            type="button"
            disabled={isFuture}
            aria-label={`${fullDateFormatter.format(item.date)}${isToday ? " (today)" : ""}`}
            aria-pressed={isSelected}
            aria-current={isToday ? "date" : undefined}
            onClick={() => onSelect(item.value)}
            className={cn(
              "flex min-w-0 flex-1 touch-manipulation flex-col items-center justify-center rounded-full py-2 transition-[color,background-color,scale] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
              isFuture
                ? "cursor-default text-foreground/[0.22] disabled:pointer-events-none"
                : isToday
                  ? "bg-foreground text-background hover:bg-foreground/90"
                  : cn("text-foreground hover:bg-muted", isSelected && "bg-muted")
            )}
          >
            <span
              className={cn(
                "text-xs leading-none font-medium",
                isToday
                  ? "text-background/70"
                  : isFuture
                    ? "text-foreground/[0.18]"
                    : "text-foreground/60"
              )}
            >
              {item.weekday}
            </span>
            <span className="mt-1 text-base leading-none font-semibold tabular-nums">
              {item.date.getDate()}
            </span>
            <span
              className={cn(
                "mt-0.5 text-xs leading-none",
                isToday
                  ? "text-background/70"
                  : isFuture
                    ? "text-foreground/[0.18]"
                    : "text-foreground/60"
              )}
            >
              {monthShortFormatter.format(item.date)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function MonthGrid({
  monthCursor,
  selectedValue,
  todayValue,
  onSelect,
}: {
  monthCursor: string
  selectedValue: string
  todayValue: string
  onSelect: (value: string) => void
}) {
  const [year, month] = monthCursor.split("-").map(Number)
  const first = new Date(year, month - 1, 1)
  const startOffset = first.getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cellCount = Math.ceil((startOffset + daysInMonth) / 7) * 7
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const dayNumber = index - startOffset + 1

    if (dayNumber < 1 || dayNumber > daysInMonth) {
      return null
    }

    const date = new Date(year, month - 1, dayNumber)

    return {
      date,
      value: toDateValue(date),
    }
  })

  return (
    <div className="grid grid-cols-7 justify-items-center gap-y-1">
      {cells.map((cell, index) => {
        if (!cell) {
          return <span key={`blank-${index}`} className="size-7" aria-hidden="true" />
        }

        const isToday = cell.value === todayValue
        const isFuture = cell.value > todayValue
        const isSelected = cell.value === selectedValue

        return (
          <Button
            key={cell.value}
            type="button"
            size="icon-sm"
            variant="ghost"
            disabled={isFuture}
            aria-label={`${fullDateFormatter.format(cell.date)}${isToday ? " (today)" : ""}`}
            aria-pressed={isSelected}
            aria-current={isToday ? "date" : undefined}
            onClick={() => onSelect(cell.value)}
            className={cn(
              "tabular-nums",
              isFuture
                ? "text-foreground/[0.22] disabled:opacity-100"
                : isToday
                  ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                  : isSelected && "bg-muted"
            )}
          >
            {cell.date.getDate()}
          </Button>
        )
      })}
    </div>
  )
}

function MonthCalendarContent({
  monthCursor,
  setMonthCursor,
  selectedValue,
  todayValue,
  onSelect,
}: {
  monthCursor: string
  setMonthCursor: (updater: (current: string) => string) => void
  selectedValue: string
  todayValue: string
  onSelect: (value: string) => void
}) {
  const currentMonth = startOfMonthValue(todayValue)

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <PopoverTitle>{monthYearFormatter.format(parseDateValue(monthCursor))}</PopoverTitle>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Previous month"
            onClick={() => setMonthCursor((current) => shiftMonth(current, -1))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Next month"
            disabled={monthCursor >= currentMonth}
            onClick={() => setMonthCursor((current) => shiftMonth(current, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div
        className="grid grid-cols-7 justify-items-center text-center text-xs text-muted-foreground"
        aria-hidden="true"
      >
        {weekdays.map((weekday, index) => (
          <span key={`${weekday}-${index}`}>{weekday}</span>
        ))}
      </div>
      <MonthGrid
        monthCursor={monthCursor}
        selectedValue={selectedValue}
        todayValue={todayValue}
        onSelect={onSelect}
      />
    </>
  )
}

function DockVariant() {
  const todayValue = PROTOTYPE_TODAY
  const [selectedValue, setSelectedValue] = useState(todayValue)

  return (
    <>
      <JournalBody
        selectedValue={selectedValue}
        todayValue={todayValue}
        dateLabel={<PlainDateHeading value={selectedValue} todayValue={todayValue} />}
        bottomPadding="pb-32"
      />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-screen-sm p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
        <div className="pointer-events-auto rounded-full border border-border bg-background p-1 shadow-sm">
          <WeekCalendar
            selectedValue={selectedValue}
            todayValue={todayValue}
            onSelect={setSelectedValue}
          />
        </div>
      </div>
    </>
  )
}

function DateLabelVariant() {
  const todayValue = PROTOTYPE_TODAY
  const [selectedValue, setSelectedValue] = useState(todayValue)
  const [open, setOpen] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => startOfMonthValue(todayValue))

  return (
    <JournalBody
      selectedValue={selectedValue}
      todayValue={todayValue}
      dateLabel={
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen)
            if (nextOpen) setMonthCursor(startOfMonthValue(selectedValue))
          }}
        >
          <PopoverTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="font-heading font-medium text-foreground/[0.5216] hover:text-foreground"
              />
            }
          >
            <CalendarDays aria-hidden="true" />
            {formatHeading(selectedValue, todayValue)}
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={8}>
            <MonthCalendarContent
              monthCursor={monthCursor}
              setMonthCursor={setMonthCursor}
              selectedValue={selectedValue}
              todayValue={todayValue}
              onSelect={(value) => {
                setSelectedValue(value)
                setOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
      }
      bottomPadding="pb-8"
    />
  )
}

function SidebarVariant() {
  const todayValue = PROTOTYPE_TODAY
  const [selectedValue, setSelectedValue] = useState(todayValue)
  const [open, setOpen] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => startOfMonthValue(todayValue))
  const selectedDate = parseDateValue(selectedValue)

  return (
    <JournalBody
      selectedValue={selectedValue}
      todayValue={todayValue}
      dateLabel={<PlainDateHeading value={selectedValue} todayValue={todayValue} />}
      bottomPadding="pb-8"
      sidebar={
        <aside className="flex w-56 shrink-0 flex-col items-stretch gap-2 border-r border-border bg-background p-3">
          <Popover
            open={open}
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen)
              if (nextOpen) setMonthCursor(startOfMonthValue(selectedValue))
            }}
          >
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-16 w-full flex-col items-start justify-center gap-0.5 rounded-2xl px-3 py-2 text-left font-heading"
                  aria-label={`Open calendar, ${formatHeading(selectedValue, todayValue)}`}
                />
              }
            >
              <span className="flex w-full items-center justify-between gap-1 text-[10px] leading-none font-medium tracking-wide text-muted-foreground uppercase">
                {monthShortFormatter.format(selectedDate)}
                <CalendarDays aria-hidden="true" className="size-3.5" />
              </span>
              <span className="text-2xl leading-none font-semibold tracking-[-0.24px] tabular-nums">
                {selectedDate.getDate()}
              </span>
              <span className="text-[10px] leading-none text-muted-foreground tabular-nums">
                {selectedDate.getFullYear()}
              </span>
            </PopoverTrigger>
            <PopoverContent side="right" align="start" sideOffset={8}>
              <MonthCalendarContent
                monthCursor={monthCursor}
                setMonthCursor={setMonthCursor}
                selectedValue={selectedValue}
                todayValue={todayValue}
                onSelect={(value) => {
                  setSelectedValue(value)
                  setOpen(false)
                }}
              />
            </PopoverContent>
          </Popover>
        </aside>
      }
    />
  )
}

function InlineVariant() {
  const todayValue = PROTOTYPE_TODAY
  const [selectedValue, setSelectedValue] = useState(todayValue)

  return (
    <JournalBody
      selectedValue={selectedValue}
      todayValue={todayValue}
      dateLabel={<PlainDateHeading value={selectedValue} todayValue={todayValue} />}
      beforeLines={
        <div className="mb-1">
          <WeekCalendar
            selectedValue={selectedValue}
            todayValue={todayValue}
            onSelect={setSelectedValue}
          />
        </div>
      }
      bottomPadding="pb-8"
    />
  )
}

const PROTOTYPE_VARIANTS = [
  { name: "Dock", Component: DockVariant },
  { name: "Date label", Component: DateLabelVariant },
  { name: "Inline", Component: InlineVariant },
  { name: "Sidebar", Component: SidebarVariant },
] as const

function CalendarPrototype() {
  const [current, setCurrent] = useState(() => {
    if (typeof window === "undefined") return 0
    const requested = Number.parseInt(
      new URLSearchParams(window.location.search).get("v") ?? "1",
      10
    )
    return requested >= 1 && requested <= PROTOTYPE_VARIANTS.length ? requested - 1 : 0
  })
  const [ready, setReady] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const highlightRef = useRef<HTMLSpanElement>(null)

  const setActive = useCallback((index: number) => {
    if (index < 0 || index >= PROTOTYPE_VARIANTS.length) return
    setCurrent(index)
    const url = new URL(window.location.href)
    url.searchParams.set("v", String(index + 1))
    window.history.replaceState(null, "", url)
  }, [])

  const moveHighlight = useCallback(() => {
    const nav = navRef.current
    const highlight = highlightRef.current

    if (!nav || !highlight) return

    const items = nav.querySelectorAll<HTMLButtonElement>(
      ".proto-picker-item:not(.proto-picker-replay)"
    )
    const item = items[current]

    if (!item) return

    highlight.style.width = `${item.offsetWidth}px`
    highlight.style.transform = `translateX(${item.offsetLeft}px)`
  }, [current])

  useLayoutEffect(() => {
    moveHighlight()
  }, [moveHighlight])

  useEffect(() => {
    window.addEventListener("resize", moveHighlight)
    return () => window.removeEventListener("resize", moveHighlight)
  }, [moveHighlight])

  useEffect(() => {
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setReady(true))
    })

    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target

      if (
        target instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
      ) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const number = Number.parseInt(event.key, 10)

      if (number >= 1 && number <= PROTOTYPE_VARIANTS.length) {
        setActive(number - 1)
      } else if (event.key === "ArrowRight") {
        setActive((current + 1) % PROTOTYPE_VARIANTS.length)
      } else if (event.key === "ArrowLeft") {
        setActive((current - 1 + PROTOTYPE_VARIANTS.length) % PROTOTYPE_VARIANTS.length)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [current, setActive])

  const ActiveVariant = PROTOTYPE_VARIANTS[current].Component

  return (
    <>
      <style>{PICKER_CSS}</style>
      <ActiveVariant key={current} />
      <nav
        ref={navRef}
        className="proto-picker"
        data-position="top"
        data-ready={ready ? "" : undefined}
        aria-label="Prototype variants"
      >
        <span ref={highlightRef} className="proto-picker-highlight" aria-hidden="true" />
        {PROTOTYPE_VARIANTS.map((variant, index) => (
          <button
            key={variant.name}
            type="button"
            className="proto-picker-item"
            data-active={current === index ? "" : undefined}
            aria-current={current === index ? "true" : undefined}
            onClick={() => setActive(index)}
          >
            {variant.name}
          </button>
        ))}
      </nav>
    </>
  )
}
