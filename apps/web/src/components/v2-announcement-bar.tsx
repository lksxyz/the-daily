import { Link, useRouterState } from "@tanstack/react-router"

export function V2AnnouncementBar() {
  const onV2 = useRouterState({
    select: (state) => state.location.pathname.startsWith("/app-v2"),
  })

  return (
    <div
      data-slot="v2-announcement"
      className="flex shrink-0 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 border-b border-primary/15 bg-primary/10 px-4 py-1.5 text-center text-xs text-primary"
    >
      <span className="font-semibold">The Daily v2 is live</span>
      {onV2 ? (
        <span className="text-muted-foreground">Journal, calendar, and focus timer.</span>
      ) : (
        <Link
          to="/app-v2"
          className="font-semibold underline underline-offset-4 transition-colors hover:text-primary/80"
        >
          Try v2 →
        </Link>
      )}
    </div>
  )
}
