import { Temporal } from "temporal-polyfill"
import { createContext, useCallback, useContext, useState, type ReactNode } from "react"

const TIMEZONE_STORAGE_KEY = "the-daily:timezone"

type TimeZoneContextValue = {
  timeZone: string
  stored: boolean
  saveTimeZone: (timeZone: string) => void
  resetToDeviceTimeZone: () => void
  ensureStoredTimeZone: () => void
}

const TimeZoneContext = createContext<TimeZoneContextValue | null>(null)

export function isValidTimeZone(value: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value }).format(0)

    return true
  } catch {
    return false
  }
}

export function detectBrowserTimeZone(): string {
  try {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone

    if (detected && isValidTimeZone(detected)) {
      return detected
    }
  } catch {
    // fall through to UTC
  }

  return "UTC"
}

export function readStoredTimeZone(): string | null {
  if (typeof window === "undefined") {
    return null
  }

  try {
    const value = window.localStorage.getItem(TIMEZONE_STORAGE_KEY)

    return value && isValidTimeZone(value) ? value : null
  } catch {
    return null
  }
}

function writeStoredTimeZone(value: string) {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.localStorage.setItem(TIMEZONE_STORAGE_KEY, value)
  } catch {
    // storage unavailable; keep the in-memory choice for this session
  }
}

export function getPlannerTimeZone(): string {
  return readStoredTimeZone() ?? detectBrowserTimeZone()
}

export function todayInTimeZone(timeZone: string): string {
  return Temporal.Now.zonedDateTimeISO(timeZone).toPlainDate().toString()
}

export function dateInTimeZone(date: Date, timeZone: string): string {
  return Temporal.Instant.from(date.toISOString())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .toString()
}

export function localDateTimeInTimeZone(iso: string, timeZone: string): string {
  const zoned = Temporal.Instant.from(iso).toZonedDateTimeISO(timeZone)
  const hour = String(zoned.hour).padStart(2, "0")
  const minute = String(zoned.minute).padStart(2, "0")

  return `${zoned.toPlainDate().toString()}T${hour}:${minute}`
}

export function instantFromLocalDateTime(local: string, timeZone: string): string {
  return Temporal.PlainDateTime.from(local).toZonedDateTime(timeZone).toInstant().toString()
}

export function nextHourSlotInTimeZone(timeZone: string): { startsAt: string; endsAt: string } {
  const now = Temporal.Now.zonedDateTimeISO(timeZone)
  let start = now.round({ smallestUnit: "hour", roundingMode: "ceil" })

  if (start.epochMilliseconds <= now.epochMilliseconds) {
    start = start.add({ hours: 1 })
  }

  const end = start.add({ hours: 1 })
  const startPlain = start.toPlainDateTime()
  const endPlain = end.toPlainDateTime()

  return {
    startsAt: `${startPlain.toPlainDate().toString()}T${String(startPlain.hour).padStart(2, "0")}:${String(startPlain.minute).padStart(2, "0")}`,
    endsAt: `${endPlain.toPlainDate().toString()}T${String(endPlain.hour).padStart(2, "0")}:${String(endPlain.minute).padStart(2, "0")}`,
  }
}

export function formatTimeInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "shortOffset",
  }).format(date)
}

export function listTimeZones(extra: string[] = []): string[] {
  const supported =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []
  const zones = new Set<string>([...supported, ...extra, "UTC"])

  return [...zones].sort((left, right) => left.localeCompare(right))
}

export function TimeZoneProvider({ children }: { children: ReactNode }) {
  const [timeZone, setTimeZone] = useState(getPlannerTimeZone)
  const [stored, setStored] = useState(() => readStoredTimeZone() !== null)

  const saveTimeZone = useCallback((value: string) => {
    if (!isValidTimeZone(value)) {
      return
    }

    writeStoredTimeZone(value)
    setTimeZone(value)
    setStored(true)
  }, [])

  const resetToDeviceTimeZone = useCallback(() => {
    const detected = detectBrowserTimeZone()
    writeStoredTimeZone(detected)
    setTimeZone(detected)
    setStored(true)
  }, [])

  const ensureStoredTimeZone = useCallback(() => {
    if (readStoredTimeZone()) {
      return
    }

    const detected = detectBrowserTimeZone()
    writeStoredTimeZone(detected)
    setTimeZone(detected)
    setStored(true)
  }, [])

  return (
    <TimeZoneContext.Provider
      value={{ timeZone, stored, saveTimeZone, resetToDeviceTimeZone, ensureStoredTimeZone }}
    >
      {children}
    </TimeZoneContext.Provider>
  )
}

export function useTimeZone(): TimeZoneContextValue {
  const value = useContext(TimeZoneContext)

  if (!value) {
    throw new Error("useTimeZone must be used inside TimeZoneProvider")
  }

  return value
}
