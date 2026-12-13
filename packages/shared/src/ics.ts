export interface CalendarEventInput {
  uid: string | null
  title: string
  notes: string | null
  location: string | null
  startAt: string
  endAt: string | null
  allDay: boolean
}

export interface ParsedIcs {
  events: CalendarEventInput[]
  skipped: number
}

interface Property {
  name: string
  params: Map<string, string>
  value: string
}

const DATE_PREFIX = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/

function unfold(input: string): string[] {
  const lines: string[] = []

  for (const line of input.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n")) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1)
    } else {
      lines.push(line)
    }
  }

  return lines
}

function parseProperty(line: string): Property | null {
  const colon = line.indexOf(":")

  if (colon < 0) {
    return null
  }

  const [name, ...rawParams] = line.slice(0, colon).split(";")
  const params = new Map<string, string>()

  for (const rawParam of rawParams) {
    const equals = rawParam.indexOf("=")

    if (equals > 0) {
      params.set(
        rawParam.slice(0, equals).toLowerCase(),
        rawParam.slice(equals + 1).replace(/^"|"$/g, "")
      )
    }
  }

  return { name: (name ?? "").toUpperCase(), params, value: line.slice(colon + 1) }
}

function unescapeText(value: string): string {
  return value.replace(/\\([\\n,;])/g, (_, character: string) =>
    character === "n" ? "\n" : character
  )
}

function parseDate(property: Property): { date: Date; allDay: boolean } | null {
  const match = DATE_PREFIX.exec(property.value.trim())

  if (!match) {
    return null
  }

  const [, year, month, day, hour, minute, second] = match
  const allDay = property.params.get("value")?.toUpperCase() === "DATE" || !hour

  const date = new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour ?? 0),
      Number(minute ?? 0),
      Number(second ?? 0)
    )
  )

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return { date, allDay }
}

function parseEvent(lines: string[]): CalendarEventInput | null {
  const properties = new Map<string, Property>()

  for (const line of lines) {
    const property = parseProperty(line)

    if (property && !properties.has(property.name)) {
      properties.set(property.name, property)
    }
  }

  const startProperty = properties.get("DTSTART")

  if (!startProperty) {
    return null
  }

  const start = parseDate(startProperty)

  if (!start) {
    return null
  }

  const endProperty = properties.get("DTEND")
  const end = endProperty ? parseDate(endProperty) : null
  const text = (name: string) => {
    const property = properties.get(name)

    return property ? unescapeText(property.value) : null
  }

  return {
    uid: text("UID")?.trim() || null,
    title: text("SUMMARY") || "(untitled event)",
    notes: text("DESCRIPTION"),
    location: text("LOCATION"),
    startAt: start.date.toISOString(),
    endAt: end?.date.toISOString() ?? null,
    allDay: start.allDay,
  }
}

export function parseIcs(input: string): ParsedIcs {
  const events: CalendarEventInput[] = []
  let skipped = 0
  let current: string[] | null = null

  for (const line of unfold(input)) {
    const upper = line.toUpperCase()

    if (upper === "BEGIN:VEVENT") {
      current = []
      continue
    }

    if (upper === "END:VEVENT") {
      if (current) {
        const event = parseEvent(current)

        if (event) {
          events.push(event)
        } else {
          skipped += 1
        }

        current = null
      }

      continue
    }

    if (current) {
      current.push(line)
    }
  }

  return { events, skipped }
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
}

function foldLine(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ""
  let bytes = 0
  let limit = 75

  for (const character of line) {
    const size = encoder.encode(character).length

    if (bytes + size > limit) {
      parts.push(current)
      current = ""
      bytes = 0
      limit = 74
    }

    current += character
    bytes += size
  }

  parts.push(current)

  return parts.join("\r\n ")
}

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function formatUtc(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours()
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

function formatDateOnly(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`
}

function dayAfter(date: Date): Date {
  return new Date(date.getTime() + 24 * 60 * 60 * 1000)
}

export function buildIcs(
  events: CalendarEventInput[],
  options: { now?: Date; calendarName?: string } = {}
): string {
  const now = options.now ?? new Date()
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Daily//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(options.calendarName ?? "The Daily")}`,
  ]

  for (const event of events) {
    const start = new Date(event.startAt)
    const end = event.endAt ? new Date(event.endAt) : null

    lines.push("BEGIN:VEVENT", `UID:${event.uid ?? `item-${escapeText(event.title)}@the-daily`}`)
    lines.push(`DTSTAMP:${formatUtc(now)}`)

    if (event.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${formatDateOnly(start)}`)
      lines.push(`DTEND;VALUE=DATE:${formatDateOnly(end ?? dayAfter(start))}`)
    } else {
      lines.push(`DTSTART:${formatUtc(start)}`)

      if (end) {
        lines.push(`DTEND:${formatUtc(end)}`)
      }
    }

    lines.push(`SUMMARY:${escapeText(event.title)}`)

    if (event.notes) {
      lines.push(`DESCRIPTION:${escapeText(event.notes)}`)
    }

    if (event.location) {
      lines.push(`LOCATION:${escapeText(event.location)}`)
    }

    lines.push("END:VEVENT")
  }

  lines.push("END:VCALENDAR")

  return lines.map(foldLine).join("\r\n") + "\r\n"
}

export function googleCalendarUrl(
  event: Pick<CalendarEventInput, "title" | "notes" | "location" | "startAt" | "endAt" | "allDay">
): string | null {
  const start = new Date(event.startAt)

  if (Number.isNaN(start.getTime())) {
    return null
  }

  const end = event.endAt ? new Date(event.endAt) : null
  const dates = event.allDay
    ? `${formatDateOnly(start)}/${formatDateOnly(
        end && end.getTime() > start.getTime() ? end : dayAfter(start)
      )}`
    : `${formatUtc(start)}/${formatUtc(
        end && end.getTime() > start.getTime() ? end : new Date(start.getTime() + 60 * 60 * 1000)
      )}`
  const params = new URLSearchParams({ action: "TEMPLATE", text: event.title, dates })

  if (event.notes) {
    params.set("details", event.notes)
  }

  if (event.location) {
    params.set("location", event.location)
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
