function pad(value: number): string {
  return String(value).padStart(2, "0")
}

export function localDayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayKey(): string {
  return localDayKey()
}

export function toDateTimeInput(value: string | null): string {
  if (!value) {
    return ""
  }

  const date = new Date(value)

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

export function fromDateTimeInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

export function formatDateTime(value: string | null): string {
  if (!value) {
    return ""
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

export function formatDate(value: string | null): string {
  if (!value) {
    return ""
  }

  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
}

export function formatEventRange(
  startAt: string | null,
  endAt: string | null,
  allDay: boolean
): string {
  if (!startAt) {
    return ""
  }

  if (allDay) {
    const start = formatDate(startAt)
    const end = endAt ? formatDate(endAt) : ""

    return end && end !== start ? `${start} – ${end}` : start
  }

  const start = formatDateTime(startAt)

  return endAt ? `${start} – ${formatDateTime(endAt)}` : start
}

export function recentDays(count: number): { key: string; label: string; isToday: boolean }[] {
  const today = new Date()

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (count - 1 - index))

    return {
      key: localDayKey(date),
      label: new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(date),
      isToday: index === count - 1,
    }
  })
}

export function streakLength(days: string[]): number {
  const checked = new Set(days)
  const cursor = new Date()

  if (!checked.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }

  let count = 0

  while (checked.has(localDayKey(cursor))) {
    count += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  return count
}
