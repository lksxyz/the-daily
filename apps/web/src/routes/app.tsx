import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router"

import { BottomNav } from "@/components/bottom-nav"
import { DayPicker } from "@/components/day-picker"
import { WeekStrip } from "@/components/week-strip"
import { authClient } from "@/lib/auth-client"
import { DaySelectionProvider } from "@/lib/day-selection"
import { PomodoroProvider } from "@/lib/pomodoro"
import { TimeZoneProvider } from "@/lib/timezone"

export const Route = createFileRoute("/app")({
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
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  return (
    <TimeZoneProvider>
      <DaySelectionProvider>
        <PomodoroProvider>
          <div className="min-h-svh bg-muted/30">
            <div className="mx-auto flex min-h-svh w-full max-w-screen-sm flex-col bg-background">
              <div className="flex h-dvh flex-col overflow-hidden">
                {pathname === "/app/event" ? null : (
                  <header className="z-30 flex shrink-0 items-center gap-2 border-b border-border bg-background p-3">
                    <DayPicker />
                    <WeekStrip />
                  </header>
                )}
                <div
                  key={pathname}
                  className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
                >
                  <Outlet />
                </div>
                <BottomNav />
              </div>
            </div>
          </div>
        </PomodoroProvider>
      </DaySelectionProvider>
    </TimeZoneProvider>
  )
}
