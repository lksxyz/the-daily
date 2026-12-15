import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/app/todo")({
  component: TodoPage,
})

function TodoPage() {
  return (
    <main className="flex flex-col gap-2 p-4">
      <h1 className="font-heading text-2xl font-semibold">Todo</h1>
      <p className="text-sm text-muted-foreground">Commitments for today.</p>
    </main>
  )
}
