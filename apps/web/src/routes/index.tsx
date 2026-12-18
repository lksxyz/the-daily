import { createFileRoute, Link } from "@tanstack/react-router"
import { CalendarDays, ListTodo, Repeat2, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/reui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { V2AnnouncementBar } from "@/components/v2-announcement-bar"

export const Route = createFileRoute("/")({
  component: LandingPage,
})

const primaryButtonClass =
  "h-12 rounded-full bg-primary px-7 text-base font-semibold text-primary-foreground hover:bg-primary/90"
const secondaryButtonClass =
  "h-12 rounded-full border-primary/30 px-6 text-base text-primary hover:bg-primary/10 hover:text-primary"

type Entry = {
  time: string
  title: string
  kind: string
  detail?: string
  icon: LucideIcon
  done?: boolean
}

const entries: Entry[] = [
  { time: "09:00", title: "Design review", kind: "Event", detail: "Studio", icon: CalendarDays },
  { time: "Anytime", title: "Draft weekly note", kind: "Todo", icon: ListTodo, done: true },
  { time: "Anytime", title: "Read 20 pages", kind: "Habit", icon: Repeat2, done: true },
  { time: "14:30", title: "Long walk", kind: "Event", detail: "Riverside", icon: CalendarDays },
]

const features = [
  {
    icon: ListTodo,
    title: "Todos end at midnight",
    body: "Finish it today, or let it go. Nothing rolls over into a growing backlog.",
  },
  {
    icon: Repeat2,
    title: "Habits build by weekday",
    body: "One tick per occurrence. Streaks count what you actually did.",
  },
  {
    icon: CalendarDays,
    title: "Events share one grid",
    body: "Import an .ics, edit each occurrence, hand off to Google Calendar.",
  },
]

function DayTimeline() {
  return (
    <ol className="flex flex-col">
      {entries.map((entry) => (
        <li key={entry.title} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3">
          <span className="pt-0.5 text-right text-xs leading-5 text-muted-foreground tabular-nums">
            {entry.time}
          </span>
          <div className="relative border-l border-border pl-4 pb-5 last:pb-0">
            <span
              aria-hidden="true"
              className="absolute top-1 -left-[5px] size-2.5 rounded-full bg-primary ring-4 ring-card"
            />
            <div className="flex items-start gap-2">
              <entry.icon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-sm font-medium break-words">{entry.title}</p>
                <p className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{entry.kind}</span>
                  {entry.detail ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="size-1 shrink-0 rounded-full bg-muted-foreground/40"
                      />
                      <span className="truncate">{entry.detail}</span>
                    </>
                  ) : null}
                  {entry.done ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="size-1 shrink-0 rounded-full bg-muted-foreground/40"
                      />
                      <span>Done</span>
                    </>
                  ) : null}
                </p>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function LandingPage() {
  return (
    <>
      <V2AnnouncementBar />
      <div className="page-enter landing-blue flex min-h-svh flex-col bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <span className="flex items-center gap-2">
            <img
              src="/apple-touch-icon.png"
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0"
            />
            <span className="text-base font-semibold tracking-tight">The Daily Mi</span>
          </span>
          <Button
            variant="ghost"
            size="lg"
            className="h-11 rounded-full px-5 text-primary hover:bg-primary/10 hover:text-primary"
            nativeButton={false}
            render={<Link to="/login" />}
          >
            Sign in
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="px-6 pt-20 pb-14 sm:pt-28 sm:pb-20">
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 text-center">
            <Badge variant="primary-light" radius="full">
              A personal daily planner
            </Badge>
            <div className="flex flex-col items-center gap-4">
              <h1 className="font-heading text-4xl leading-[1.02] font-semibold tracking-tight text-balance sm:text-6xl">
                Your day, finally on one line.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
                Todos, habits, and events in one quiet timeline. Nothing carries over.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                className={primaryButtonClass}
                nativeButton={false}
                render={<Link to="/login" />}
              >
                Start today
              </Button>
              <Button
                size="lg"
                variant="outline"
                className={secondaryButtonClass}
                nativeButton={false}
                render={<a href="#how-it-works" />}
              >
                How it works
              </Button>
            </div>
          </div>
        </section>

        <section className="px-6 pb-20">
          <div className="mx-auto w-full max-w-2xl">
            <Card>
              <CardHeader>
                <CardTitle>Today</CardTitle>
                <CardDescription>
                  Tue, 15 December · Three commitments, one timeline.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DayTimeline />
              </CardContent>
            </Card>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-8 border-t border-border/60 px-6 py-16">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
            <div className="flex max-w-xl flex-col gap-2">
              <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                What a day holds
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                One timeline, three kinds of commitment. Past days stay readable.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {features.map((item) => (
                <Card key={item.title}>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <item.icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                      <CardTitle>{item.title}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 pb-24">
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-4 text-center">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              One day is enough.
            </h2>
            <p className="text-sm text-muted-foreground">
              No projects, tags, or backlog. Start with today.
            </p>
            <Button
              size="lg"
              className={primaryButtonClass}
              nativeButton={false}
              render={<Link to="/login" />}
            >
              Start today
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 px-6 py-8">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>The Daily Mi</span>
          <span>Todos, habits, and events for one day.</span>
        </div>
      </footer>
      </div>
    </>
  )
}
