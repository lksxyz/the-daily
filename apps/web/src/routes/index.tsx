import { createFileRoute, redirect } from "@tanstack/react-router"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const { data } = await authClient.getSession()

    if (data?.user) {
      throw redirect({ to: "/app" })
    }
  },
  component: SignInPage,
})

function SignInPage() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function signIn() {
    setPending(true)
    setError(null)

    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: `${window.location.origin}/app`,
    })

    if (result.error) {
      setError(result.error.message ?? "Unable to sign in.")
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>The Daily</CardTitle>
          <CardDescription>Sign in to continue.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button className="w-full" disabled={pending} onClick={signIn}>
            {pending ? "Redirecting…" : "Continue with Google"}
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
