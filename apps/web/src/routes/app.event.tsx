import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/app/event")({
  component: EventPage,
})

function EventPage() {
  return (
    <main className="flex flex-col gap-2 p-4">
      <h1 className="font-heading text-2xl font-semibold">Event</h1>
      <p className="text-sm text-muted-foreground">Your scheduled events.</p>
    </main>
  )
}
