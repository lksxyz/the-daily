import { createRootRoute, Outlet } from "@tanstack/react-router"

import { ThemeProvider } from "@/lib/theme"

function RootLayout() {
  return (
    <ThemeProvider>
      <Outlet />
    </ThemeProvider>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
})
