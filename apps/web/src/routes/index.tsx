import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"

export const Route = createFileRoute("/")({
  component: WelcomePage,
})

function WelcomePage() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function signIn() {
    setPending(true)
    setError(null)

    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: `${window.location.origin}/app`,
    })

    if (error) {
      setError(error.message ?? "Unable to sign in.")
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-6 py-12 text-foreground">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Welcome to The Daily Mi.</CardTitle>
          <CardDescription>A quiet place for your day.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button className="w-full" disabled={pending} onClick={signIn}>
            {pending ? "Signing in..." : "Sign in with Google"}
          </Button>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </main>
  )
}
