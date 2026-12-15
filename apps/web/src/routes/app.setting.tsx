import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"

export const Route = createFileRoute("/app/setting")({
  component: SettingPage,
})

function SettingPage() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    await authClient.signOut()
    await navigate({ to: "/" })
  }

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl font-semibold">Setting</h1>
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button className="w-full" variant="outline" disabled={pending} onClick={signOut}>
            {pending ? "Signing out..." : "Sign out"}
          </Button>
        </CardContent>
      </Card>
    </main>
  )
}
