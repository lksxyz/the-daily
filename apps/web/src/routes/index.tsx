import { createFileRoute, Link } from "@tanstack/react-router"
import { CalendarDays, ListTodo, Repeat2, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export const Route = createFileRoute("/")({
  component: LandingPage,
})

const commitments: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ListTodo,
    title: "Todos",
    body: "Bound to today. Finish it, or let it be missed at midnight. Nothing rolls over.",
  },
  {
    icon: Repeat2,
    title: "Habits",
    body: "Weekly schedule, one tick per occurrence. Streaks count what you actually did.",
  },
  {
    icon: CalendarDays,
    title: "Events",
    body: "One hour grid for the day. Import an .ics, edit each occurrence, hand off to Google Calendar.",
  },
]

function LandingPage() {
  return (
    <main className="flex flex-col text-foreground">
      <section className="flex min-h-svh flex-col px-6 pt-6 pb-16">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
          <header className="flex items-center justify-between">
            <span className="text-sm font-semibold tracking-tight">The Daily Mi</span>
            <Link
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              to="/login"
            >
              Sign in
            </Link>
          </header>

          <div className="flex flex-1 flex-col justify-center py-16">
            <p className="text-sm text-muted-foreground">A personal daily planner</p>
            <h1 className="mt-3 text-4xl leading-tight font-semibold tracking-tight text-balance">
              One day. One timeline. Three kinds of commitment.
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground text-pretty">
              A quiet place for your day. Todos end when the day ends, habits recur by weekday, and
              events sit on a single hour grid.
            </p>
            <div className="mt-8 flex items-center gap-4">
              <Button className="h-10 px-4" render={<Link to="/login" />}>
                Start today
              </Button>
              <a
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                href="#how-it-works"
              >
                How it works
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-8 border-t border-border px-6 py-16">
        <div className="mx-auto w-full max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight text-balance">
            What a day holds
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
            One timeline, three kinds of commitment. Past days stay readable, never editable.
          </p>
          <ul className="mt-8 flex flex-col gap-px overflow-hidden rounded-xl bg-border ring-1 ring-foreground/10">
            {commitments.map((item) => (
              <li key={item.title} className="flex gap-4 bg-card p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <item.icon aria-hidden className="size-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-medium">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  )
}
