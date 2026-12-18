import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import { useState, type FormEvent } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { V2AnnouncementBar } from "@/components/v2-announcement-bar"
import { authClient } from "@/lib/auth-client"
import { getTurnstileToken } from "@/lib/turnstile"

export const Route = createFileRoute("/login")({
  component: LoginPage,
})

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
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
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [emailPending, setEmailPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const pending = emailPending || googlePending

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
    <main className="flex min-h-svh flex-col bg-muted/30">
      <V2AnnouncementBar />
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4">
        <Link className="flex items-center gap-2 text-sm font-semibold tracking-tight" to="/">
          <img
            src="/apple-touch-icon.png"
            alt=""
            width={24}
            height={24}
            className="size-6 shrink-0"
          />
          <span>The Daily Mi</span>
        </Link>
        <Link
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          to="/"
        >
          Back home
        </Link>
      </header>

      <div className="flex flex-1 items-center justify-center px-5 py-6 sm:py-10">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>One account, one private planner.</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>Could not sign in</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <form className="flex flex-col gap-4" onSubmit={signInWithEmail} aria-busy={pending}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    required
                    spellCheck={false}
                    disabled={pending}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Password"
                      required
                      disabled={pending}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="button"
                        size="icon-sm"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        disabled={pending}
                        onClick={() => setShowPassword((visible) => !visible)}
                      >
                        {showPassword ? (
                          <EyeOffIcon aria-hidden="true" />
                        ) : (
                          <EyeIcon aria-hidden="true" />
                        )}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>
              </FieldGroup>

              <Button className="w-full" type="submit" disabled={pending}>
                {emailPending ? "Signing in..." : "Sign in with email"}
              </Button>
            </form>

            <FieldSeparator className="text-xs">Or continue with</FieldSeparator>

            <Button
              className="w-full"
              type="button"
              variant="outline"
              disabled={pending}
              onClick={signInWithGoogle}
            >
              <GoogleIcon />
              {googlePending ? "Signing in..." : "Continue with Google"}
            </Button>
          </CardContent>

          <CardFooter>
            <p className="w-full text-center text-xs text-muted-foreground">
              Not sure yet?{" "}
              <Link
                className="underline underline-offset-4 transition-colors hover:text-foreground"
                to="/"
                hash="how-it-works"
              >
                See how a day works
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </main>
  )
}
