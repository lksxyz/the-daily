import { Link, useNavigate } from "@tanstack/react-router"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  House,
  ListTodo,
  LogOut,
  Moon,
  Repeat2,
  Sun,
} from "lucide-react"
import { useState } from "react"
import { cn } from "cn"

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
import { Button, buttonVariants } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { authClient } from "@/lib/auth-client"
import { useDaySelection } from "@/lib/day-selection"
import { useTheme } from "@/lib/theme"
import { todayInTimeZone, useTimeZone } from "@/lib/timezone"

const weekdays = ["S", "M", "T", "W", "T", "F", "S"]
const monthShortFormatter = new Intl.DateTimeFormat("en-GB", { month: "short" })
const monthYearFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
})
const fullDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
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

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

function toDateValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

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

function AppActions({ side }: { side: "right" | "bottom" }) {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)

    try {
      await authClient.signOut()
      setLogoutOpen(false)
      await navigate({ to: "/login" })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <TooltipProvider delay={300}>
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={<Link to="/app-v2" aria-label="Home" />}
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <House aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side={side}>Home</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={theme === "dark" ? "Switch to light" : "Switch to dark"}
                  onClick={toggleTheme}
                />
              }
            >
              {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </TooltipTrigger>
            <TooltipContent side={side}>
              {theme === "dark" ? "Switch to light" : "Switch to dark"}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Log out"
                  onClick={() => setLogoutOpen(true)}
                />
              }
            >
              <LogOut aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side={side}>Log out</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>

      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription>
              You will need to sign in again to access your planner.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={pending} onClick={signOut}>
              {pending ? "Logging out..." : "Log out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

const sidebarMenu = [
  { to: "/app-v2/todo", label: "Todo", description: "Tasks for today", icon: ListTodo },
  { to: "/app-v2/habit", label: "Habit", description: "Daily check-offs", icon: Repeat2 },
  { to: "/app-v2/event", label: "Event", description: "Plans on calendar", icon: CalendarDays },
] as const

function SidebarMenu() {
  return (
    <nav aria-label="Sections" className="flex w-full flex-col gap-2">
      {sidebarMenu.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeProps={{ className: "border-foreground/15 bg-muted", "aria-current": "page" }}
          className="flex h-16 w-full flex-col items-start justify-center gap-0.5 rounded-2xl border border-border bg-transparent px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span className="flex items-center gap-1.5">
            <item.icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="text-sm leading-none font-semibold text-foreground">{item.label}</span>
          </span>
          <span className="text-xs leading-tight text-muted-foreground">{item.description}</span>
        </Link>
      ))}
    </nav>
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
    <div className="grid grid-cols-7 justify-items-center gap-y-1.5">
      {cells.map((cell, index) => {
        if (!cell) {
          return <span key={`blank-${index}`} className="size-9" aria-hidden="true" />
        }

        const isToday = cell.value === todayValue
        const isFuture = cell.value > todayValue
        const isSelected = cell.value === selectedValue

        return (
          <Button
            key={cell.value}
            type="button"
            size="icon"
            variant="ghost"
            disabled={isFuture}
            aria-label={`${fullDateFormatter.format(cell.date)}${isToday ? " (today)" : ""}`}
            aria-pressed={isSelected}
            aria-current={isToday ? "date" : undefined}
            onClick={() => onSelect(cell.value)}
            className={cn(
              "size-9 tabular-nums",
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

function CalendarPicker({ variant }: { variant: "sidebar" | "content" }) {
  const { date, setDate } = useDaySelection()
  const { timeZone } = useTimeZone()
  const todayValue = todayInTimeZone(timeZone)
  const selectedValue = date ?? todayValue
  const [open, setOpen] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => startOfMonthValue(selectedValue))
  const selectedDate = parseDateValue(selectedValue)
  const currentMonth = startOfMonthValue(todayValue)
  const side = variant === "sidebar" ? "right" : "bottom"

  return (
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
            className={cn(
              variant === "sidebar"
                ? "size-32 flex-col items-start justify-between gap-1 rounded-2xl p-3 text-left font-heading"
                : "h-10 gap-2 rounded-full px-3 font-heading font-medium"
            )}
            aria-label={`Open calendar, ${fullDateFormatter.format(selectedDate)}`}
          />
        }
      >
        {variant === "sidebar" ? (
          <>
            <span className="flex w-full items-center justify-between gap-1 text-xs leading-none font-medium tracking-wide text-muted-foreground uppercase">
              {monthShortFormatter.format(selectedDate)}
              <CalendarDays aria-hidden="true" className="size-4" />
            </span>
            <span className="text-4xl leading-none font-semibold tracking-[-0.36px] tabular-nums">
              {selectedDate.getDate()}
            </span>
            <span className="text-xs leading-none text-muted-foreground tabular-nums">
              {selectedDate.getFullYear()}
            </span>
          </>
        ) : (
          <>
            <CalendarDays aria-hidden="true" />
            {formatHeading(selectedValue, todayValue)}
          </>
        )}
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align="start"
        sideOffset={8}
        className="w-[22rem] max-w-[calc(100vw-1.5rem)]"
      >
        <div className="flex items-center justify-between gap-2">
          <PopoverTitle className="text-base">
            {monthYearFormatter.format(parseDateValue(monthCursor))}
          </PopoverTitle>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Previous month"
              onClick={() => setMonthCursor((current) => shiftMonth(current, -1))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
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
          className="grid grid-cols-7 justify-items-center text-center text-sm text-muted-foreground"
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
          onSelect={(value) => {
            setDate(value)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

export function CalendarSidebar() {
  return (
    <aside className="hidden w-40 shrink-0 flex-col items-center gap-3 overflow-y-auto border-r border-border bg-background p-3 lg:flex">
      <AppActions side="right" />
      <CalendarPicker variant="sidebar" />
      <SidebarMenu />
    </aside>
  )
}

export function CalendarContentTrigger() {
  return (
    <div className="flex flex-col gap-2">
      <AppActions side="bottom" />
      <CalendarPicker variant="content" />
    </div>
  )
}
