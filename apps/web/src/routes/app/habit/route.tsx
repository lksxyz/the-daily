import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/app/habit")({
  component: HabitLayout,
})

function HabitLayout() {
  return <Outlet />
}
