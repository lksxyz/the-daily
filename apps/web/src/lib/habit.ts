export const weekdayOptions = [
  { value: 1, letter: "M", short: "Mon", name: "Monday" },
  { value: 2, letter: "T", short: "Tue", name: "Tuesday" },
  { value: 3, letter: "W", short: "Wed", name: "Wednesday" },
  { value: 4, letter: "T", short: "Thu", name: "Thursday" },
  { value: 5, letter: "F", short: "Fri", name: "Friday" },
  { value: 6, letter: "S", short: "Sat", name: "Saturday" },
  { value: 7, letter: "S", short: "Sun", name: "Sunday" },
]

export function formatSchedule(weekdays: number[]): string {
  const sorted = [...weekdays].sort((a, b) => a - b)

  if (sorted.length === 7) {
    return "Every day"
  }

  if (sorted.length === 5 && sorted.every((day, index) => day === index + 1)) {
    return "Weekdays"
  }

  if (sorted.length === 2 && sorted[0] === 6 && sorted[1] === 7) {
    return "Weekends"
  }

  return weekdayOptions
    .filter((option) => sorted.includes(option.value))
    .map((option) => option.short)
    .join(", ")
}

export function repeatSummary(weekdays: number[]): string {
  if (weekdays.length === 0) {
    return "Pick at least one day"
  }

  const schedule = formatSchedule(weekdays)

  if (schedule === "Every day") {
    return "Repeats every day"
  }

  if (schedule === "Weekdays") {
    return "Repeats on weekdays"
  }

  if (schedule === "Weekends") {
    return "Repeats on weekends"
  }

  return `Repeats on ${schedule}`
}

export function streakLabel(streak: number): string {
  return streak === 0 ? "No streak" : `${streak} day${streak === 1 ? "" : "s"} streak`
}
