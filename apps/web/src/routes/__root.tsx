import { createRootRoute, Outlet } from "@tanstack/react-router"

function RootLayout() {
  return (
    <div className="min-h-svh bg-[#f7f7f7]">
      <div className="mx-auto flex min-h-svh w-full max-w-screen-sm flex-col bg-background">
        <Outlet />
      </div>
    </div>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
})
