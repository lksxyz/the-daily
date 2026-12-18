import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"

import { CalendarContentTrigger, CalendarSidebar } from "@/components/calendar-sidebar"
import { PomodoroCard } from "@/components/pomodoro-card"
import { V2AnnouncementBar } from "@/components/v2-announcement-bar"
import { authClient } from "@/lib/auth-client"
import { DaySelectionProvider } from "@/lib/day-selection"
import { PomodoroProvider, usePomodoro } from "@/lib/pomodoro"
import { TimeZoneProvider } from "@/lib/timezone"

export const Route = createFileRoute("/app-v2")({
  beforeLoad: async () => {
    const { data: session } = await authClient.getSession()

    if (!session?.user) {
      throw redirect({ to: "/login" })
    }

    return { user: session.user }
  },
  component: AppLayout,
})

function AppLayout() {
  return (
    <TimeZoneProvider>
      <DaySelectionProvider>
        <PomodoroProvider>
          <AppLayoutShell />
        </PomodoroProvider>
      </DaySelectionProvider>
    </TimeZoneProvider>
  )
}

function AppLayoutShell() {
  const { timer } = usePomodoro()

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-muted/30">
      <V2AnnouncementBar />
      <div className="flex min-h-0 w-full flex-1 overflow-hidden">
        <CalendarSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto flex min-h-0 w-full max-w-screen-sm flex-1 flex-col overflow-hidden bg-background">
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
              <div className="p-3 pb-0 lg:hidden">
                <CalendarContentTrigger />
              </div>
              {timer ? (
                <div className="px-5 pt-5">
                  <PomodoroCard />
                </div>
              ) : null}
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
