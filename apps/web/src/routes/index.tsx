import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"

const formattedDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
}).format(new Date())

export const Route = createFileRoute("/")({
  component: WelcomePage,
})

function WelcomePage() {
  const { data: session, isPending } = authClient.useSession()
  const user = session?.user
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function signIn() {
    setPending(true)
    setError(null)

    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: window.location.origin,
    })

    if (result.error) {
      setError(result.error.message ?? "Unable to sign in.")
      setPending(false)
    }
  }

  async function signOut() {
    setPending(true)
    await authClient.signOut()
    setPending(false)
  }

  return (
    <main className="page-container flex min-h-svh items-center justify-center py-8">
      <div className="page-content landing-enter flex max-w-xl flex-col items-start gap-6 text-left">
        <p className="text-sm text-muted-foreground">{formattedDate}</p>

        <h1 className="font-heading text-4xl leading-snug font-semibold sm:text-5xl">
          Welcome to The Daily Mi.
        </h1>

        <p className="text-base text-muted-foreground">
          A quiet place for your day. Sign in to get started.
        </p>

        {isPending ? null : user ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
            <Button variant="outline" disabled={pending} onClick={signOut}>
              Sign out
            </Button>
          </div>
        ) : (
          <Button
            className="h-11 rounded-full px-6 text-base font-semibold"
            disabled={pending}
            onClick={signIn}
          >
            Continue with Google
          </Button>
        )}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  )
}
