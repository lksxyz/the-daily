import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"
import { getTurnstileToken } from "@/lib/turnstile"

export const Route = createFileRoute("/login")({
  component: LoginPage,
})

const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
        fill="#EA4335"
      />
    </svg>
  )
}

function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [emailPending, setEmailPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)

  async function signInWithGoogle() {
    setError(null)
    setGooglePending(true)

    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}/app`,
      })

      if (error) {
        setError(error.message ?? "Unable to sign in.")
        setGooglePending(false)
      }
    } catch {
      setError("Unable to sign in.")
      setGooglePending(false)
    }
  }

  async function signInWithEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setEmailPending(true)

    try {
      const captchaToken = await getTurnstileToken()
      const { error } = await authClient.signIn.email({
        email,
        password,
        callbackURL: `${window.location.origin}/app`,
        fetchOptions: captchaToken
          ? { headers: { "x-captcha-response": captchaToken } }
          : undefined,
      })

      if (error) {
        setError(error.message ?? "Unable to sign in.")
        setEmailPending(false)
        return
      }

      await navigate({ to: "/app" })
    } catch {
      setError("Unable to sign in.")
      setEmailPending(false)
    }
  }

  return (
    <main className="flex min-h-svh flex-col px-5 py-4">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <header className="flex items-center justify-between">
          <Link className="text-sm font-semibold tracking-tight" to="/">
            The Daily Mi
          </Link>
          <Link
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            to="/"
          >
            Back home
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center py-4">
          <Card className="w-full" size="sm">
            <CardHeader>
              <CardTitle>Sign in</CardTitle>
              <CardDescription>One account, one private planner.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <form className="flex flex-col gap-3" onSubmit={signInWithEmail}>
                <input
                  aria-label="Email"
                  autoComplete="email"
                  className={inputClass}
                  disabled={emailPending}
                  name="email"
                  placeholder="Email"
                  required
                  spellCheck={false}
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <input
                  aria-label="Password"
                  autoComplete="current-password"
                  className={inputClass}
                  disabled={emailPending}
                  name="password"
                  placeholder="Password"
                  required
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <Button className="h-11 w-full" disabled={emailPending} type="submit">
                  {emailPending ? "Signing in..." : "Sign in with email"}
                </Button>
              </form>

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>

              <Button
                className="h-11 w-full gap-2.5 border-[#dadce0] bg-white text-[#3c4043] hover:bg-[#f8f9fa] hover:text-[#202124] focus-visible:border-[#dadce0] focus-visible:ring-[#1a73e8]/25 dark:border-[#dadce0] dark:bg-white dark:text-[#3c4043] dark:hover:bg-[#f8f9fa] dark:hover:text-[#202124]"
                disabled={googlePending}
                onClick={signInWithGoogle}
                type="button"
                variant="outline"
              >
                <GoogleIcon />
                {googlePending ? "Signing in..." : "Sign in with Google"}
              </Button>

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}
