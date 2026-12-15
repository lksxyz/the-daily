import { useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"
import { useDaySelection } from "@/lib/day-selection"
import {
  detectBrowserTimeZone,
  formatTimeInTimeZone,
  listTimeZones,
  useTimeZone,
} from "@/lib/timezone"

export const Route = createFileRoute("/app/setting")({
  component: SettingPage,
})

function previewFor(timeZone: string): string {
  return formatTimeInTimeZone(new Date(), timeZone)
}

function SettingPage() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setDate } = useDaySelection()
  const { timeZone, stored, saveTimeZone, resetToDeviceTimeZone } = useTimeZone()
  const deviceTimeZone = detectBrowserTimeZone()
  const [pending, setPending] = useState(false)
  const [draft, setDraft] = useState(timeZone)
  const [preview, setPreview] = useState(() => previewFor(timeZone))
  const [message, setMessage] = useState<string | null>(null)
  const zones = useMemo(() => listTimeZones([timeZone, deviceTimeZone]), [timeZone, deviceTimeZone])

  useEffect(() => {
    const interval = setInterval(() => {
      setPreview(formatTimeInTimeZone(new Date(), draft))
    }, 60_000)

    return () => clearInterval(interval)
  }, [draft])

  function applyTimeZone(value: string) {
    saveTimeZone(value)
    setDate(null)
    queryClient.invalidateQueries()
    setMessage(`Planner timezone saved: ${value}.`)
  }

  function applyDeviceTimeZone() {
    const detected = detectBrowserTimeZone()
    resetToDeviceTimeZone()
    setDraft(detected)
    setPreview(previewFor(detected))
    setDate(null)
    queryClient.invalidateQueries()
    setMessage(`Using device timezone: ${detected}.`)
  }

  async function signOut() {
    setPending(true)
    await authClient.signOut()
    await navigate({ to: "/login" })
  }

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl font-semibold">Setting</h1>
      <Card>
        <CardHeader>
          <CardTitle>Timezone</CardTitle>
          <CardDescription>Times and days across the planner use this timezone.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Saved: <span className="font-medium text-foreground">{timeZone}</span>
            {preview ? ` · ${preview}` : ""}
          </p>
          {stored && timeZone !== deviceTimeZone ? (
            <p className="text-sm text-muted-foreground">
              Device timezone is {deviceTimeZone}. You are using a saved override.
            </p>
          ) : null}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Planner timezone</span>
            <select
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                setPreview(previewFor(event.target.value))
                setMessage(null)
              }}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {draft !== timeZone ? <option value={draft}>{draft}</option> : null}
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-11"
              disabled={draft === timeZone}
              onClick={() => applyTimeZone(draft)}
            >
              Save timezone
            </Button>
            <Button type="button" variant="outline" className="h-11" onClick={applyDeviceTimeZone}>
              Use device timezone
            </Button>
          </div>
          {message ? (
            <p role="status" className="text-sm text-muted-foreground">
              {message}
            </p>
          ) : null}
        </CardContent>
      </Card>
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
