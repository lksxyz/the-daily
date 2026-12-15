import { Temporal } from "temporal-polyfill"

import { HttpError } from "./http.ts"

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Temporal.Now.zonedDateTimeISO(timeZone)
    return true
  } catch {
    return false
  }
}

export function timezoneFromRequest(request: Request, url: URL): string {
  const timeZone = request.headers.get("x-timezone") ?? url.searchParams.get("tz") ?? "UTC"

  if (!isValidTimeZone(timeZone)) {
    throw new HttpError(400, "Invalid timezone")
  }

  return timeZone
}

export function todayIn(timeZone: string): string {
  return Temporal.Now.zonedDateTimeISO(timeZone).toPlainDate().toString()
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  try {
    return Temporal.PlainDate.from(value).toString() === value
  } catch {
    return false
  }
}

export function addDays(day: string, days: number): string {
  return Temporal.PlainDate.from(day).add({ days }).toString()
}

export function addMonths(day: string, months: number): string {
  return Temporal.PlainDate.from(day).add({ months }).toString()
}

export function dayOfWeek(day: string): number {
  return Temporal.PlainDate.from(day).dayOfWeek
}

export function dayBounds(day: string, timeZone: string): { start: Date; end: Date } {
  const date = Temporal.PlainDate.from(day)
  const start = date.toZonedDateTime({ timeZone, plainTime: "00:00" }).toInstant()
  const end = date.add({ days: 1 }).toZonedDateTime({ timeZone, plainTime: "00:00" }).toInstant()

  return { start: new Date(start.toString()), end: new Date(end.toString()) }
}

export function startOfDay(day: string, timeZone: string): Date {
  return dayBounds(day, timeZone).start
}

export function localDay(instant: Date, timeZone: string): string {
  return Temporal.Instant.from(instant.toISOString())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .toString()
}

export function localDatePart(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

export function localDateTimeKey(date: Date): string {
  const hour = String(date.getHours()).padStart(2, "0")
  const minute = String(date.getMinutes()).padStart(2, "0")
  const second = String(date.getSeconds()).padStart(2, "0")

  return `${localDatePart(date)}T${hour}:${minute}:${second}`
}

export function floatingToInstant(date: Date, timeZone: string): Date {
  const plain = Temporal.PlainDateTime.from({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
    millisecond: date.getMilliseconds(),
  })

  return new Date(plain.toZonedDateTime(timeZone).toInstant().toString())
}
