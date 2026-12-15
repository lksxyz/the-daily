import { Link } from "@tanstack/react-router"
import { CalendarClock, CalendarDays, ListTodo, Repeat2, Settings } from "lucide-react"
import { cn } from "cn"

import { entityTone } from "@/components/app-ui"

const tabs = [
  { to: "/app", label: "Timeline", icon: CalendarClock, tone: null },
  { to: "/app/habit", label: "Habits", icon: Repeat2, tone: entityTone.habit.icon },
  { to: "/app/todo", label: "Todos", icon: ListTodo, tone: entityTone.todo.icon },
  { to: "/app/event", label: "Events", icon: CalendarDays, tone: entityTone.event.icon },
  { to: "/app/setting", label: "Settings", icon: Settings, tone: null },
] as const

export function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="z-20 shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="mx-auto grid max-w-screen-sm grid-cols-5 gap-1 px-2 py-2">
        {tabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.to === "/app" }}
            className="flex touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            activeProps={{
              className: "bg-muted text-foreground dark:bg-muted/50",
              "aria-current": "page",
            }}
          >
            <tab.icon aria-hidden="true" className={cn("size-4", tab.tone)} />
            <span>{tab.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}
