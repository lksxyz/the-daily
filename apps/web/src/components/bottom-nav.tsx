import { Link } from "@tanstack/react-router"
import { CalendarClock, CalendarDays, ListTodo, Repeat2, Settings } from "lucide-react"
import { cn } from "cn"

const tabs = [
  { to: "/app", label: "Timeline", icon: CalendarClock },
  { to: "/app/habit", label: "Habit", icon: Repeat2 },
  { to: "/app/todo", label: "Todo", icon: ListTodo },
  { to: "/app/event", label: "Event", icon: CalendarDays },
  { to: "/app/setting", label: "Setting", icon: Settings },
] as const

export function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="z-20 shrink-0 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md"
    >
      <div className="relative mx-auto grid max-w-screen-sm grid-cols-5">
        {tabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.to === "/app" }}
            className="group relative z-10 flex touch-manipulation select-none flex-col items-center justify-center gap-0.5 py-2.5 text-xs font-medium transition-[color,transform] duration-150 ease-[var(--ease-out)] active:scale-95 motion-reduce:transition-none"
            activeProps={{ className: "text-primary" }}
            inactiveProps={{ className: "text-muted-foreground" }}
          >
            {({ isActive }) => (
              <>
                <span className="relative inline-flex">
                  <tab.icon
                    aria-hidden="true"
                    className={cn(
                      "size-6 transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                      isActive ? "scale-110 text-primary" : "scale-100"
                    )}
                  />
                  {isActive ? (
                    <span className="nav-dot absolute top-0 right-0 size-2.5 rounded-full bg-primary ring-2 ring-background" />
                  ) : null}
                </span>
                <span>{tab.label}</span>
              </>
            )}
          </Link>
        ))}
      </div>
    </nav>
  )
}
