import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/app-v2/habit")({
  component: HabitLayout,
})

function HabitLayout() {
  return <Outlet />
}
