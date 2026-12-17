import { useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useMemo, useState } from "react"

import { PageHeader } from "@/components/app-ui"
import { Alert, AlertDescription } from "@/components/reui/alert"
import { Frame, FramePanel } from "@/components/reui/frame"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { authClient } from "@/lib/auth-client"
import { useDaySelection } from "@/lib/day-selection"
import {
  detectBrowserTimeZone,
  formatTimeInTimeZone,
  listTimeZones,
  useTimeZone,
} from "@/lib/timezone"

export const Route = createFileRoute("/app-v2/setting")({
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
    <main className="flex flex-1 flex-col gap-3 p-3">
      <PageHeader title="Settings" description="Timezone and account." />

      <Frame spacing="default">
        <FramePanel className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-semibold">Timezone</h2>
            <p className="text-sm text-muted-foreground">
              Times and days across the planner use this timezone.
            </p>
          </div>

          <p className="text-sm text-muted-foreground">
            Saved: <span className="font-medium text-foreground">{timeZone}</span>
            {preview ? `, ${preview}` : ""}
          </p>
          {stored && timeZone !== deviceTimeZone ? (
            <p className="text-sm text-muted-foreground">
              Device timezone is {deviceTimeZone}. You are using a saved override.
            </p>
          ) : null}

          <Field>
            <FieldLabel htmlFor="planner-timezone">Planner timezone</FieldLabel>
            <NativeSelect
              id="planner-timezone"
              className="w-full"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                setPreview(previewFor(event.target.value))
                setMessage(null)
              }}
            >
              {draft !== timeZone ? (
                <NativeSelectOption value={draft}>{draft}</NativeSelectOption>
              ) : null}
              {zones.map((zone) => (
                <NativeSelectOption key={zone} value={zone}>
                  {zone}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={draft === timeZone}
              onClick={() => applyTimeZone(draft)}
            >
              Save timezone
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={applyDeviceTimeZone}>
              Use device timezone
            </Button>
          </div>

          {message ? (
            <Alert variant="success" role="status">
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          ) : null}
        </FramePanel>
      </Frame>

      <Frame spacing="default">
        <FramePanel className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-semibold">Account</h2>
            <p className="text-sm break-words text-muted-foreground">{user.email}</p>
          </div>
          <Button className="w-full" variant="outline" disabled={pending} onClick={signOut}>
            {pending ? "Signing out..." : "Sign out"}
          </Button>
        </FramePanel>
      </Frame>
    </main>
  )
}
