import { describe, expect, it } from "vitest"

import { buildIcs, googleCalendarUrl, parseIcs } from "./ics.ts"
import { createItemSchema } from "./items.ts"

const sample = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "UID:event-1@example.com",
  "DTSTART:20261220T090000Z",
  "DTEND:20261220T100000Z",
  "SUMMARY:Team sync\\, weekly",
  "DESCRIPTION:Line one\\nLine two",
  "LOCATION:Room 4",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:event-2@example.com",
  "DTSTART;VALUE=DATE:20261225",
  "SUMMARY:Holiday",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n")

describe("parseIcs", () => {
  it("reads timed and all-day events", () => {
    const { events, skipped } = parseIcs(sample)

    expect(skipped).toBe(0)
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({
      uid: "event-1@example.com",
      title: "Team sync, weekly",
      notes: "Line one\nLine two",
      location: "Room 4",
      startAt: "2026-12-20T09:00:00.000Z",
      endAt: "2026-12-20T10:00:00.000Z",
      allDay: false,
    })
    expect(events[1]).toMatchObject({
      title: "Holiday",
      startAt: "2026-12-25T00:00:00.000Z",
      allDay: true,
    })
  })

  it("unfolds long lines", () => {
    const folded = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:folded@example.com",
      "DTSTART:20261220T090000Z",
      "SUMMARY:A very long summary that was folded across",
      "  multiple lines by the exporting calendar",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n")

    expect(parseIcs(folded).events[0]?.title).toBe(
      "A very long summary that was folded across multiple lines by the exporting calendar"
    )
  })

  it("skips events without a start", () => {
    const broken = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:broken@example.com",
      "SUMMARY:No start",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n")

    expect(parseIcs(broken)).toEqual({ events: [], skipped: 1 })
  })
})

describe("buildIcs", () => {
  const now = new Date("2026-12-13T12:00:00Z")

  it("round-trips events with escaping and folding", () => {
    const events = [
      {
        uid: "round-trip@example.com",
        title: "Review, plan; ship",
        notes: "First line\nSecond line",
        location: "HQ, floor 3",
        startAt: "2026-12-20T09:00:00.000Z",
        endAt: "2026-12-20T10:00:00.000Z",
        allDay: false,
      },
      {
        uid: "holiday@example.com",
        title: "Holiday",
        notes: null,
        location: null,
        startAt: "2026-12-25T00:00:00.000Z",
        endAt: "2026-12-26T00:00:00.000Z",
        allDay: true,
      },
    ]
    const ics = buildIcs(events, { now })
    const parsed = parseIcs(ics)

    expect(ics).toContain("\r\n")
    expect(parsed.events).toEqual(events)
  })

  it("folds lines to 75 octets", () => {
    const ics = buildIcs(
      [
        {
          uid: null,
          title: "Ł".repeat(60),
          notes: null,
          location: null,
          startAt: "2026-12-20T09:00:00.000Z",
          endAt: null,
          allDay: false,
        },
      ],
      { now }
    )

    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    }
  })
})

describe("googleCalendarUrl", () => {
  it("builds a timed template link", () => {
    const url = new URL(
      googleCalendarUrl({
        title: "Team sync",
        notes: "Agenda",
        location: "Room 4",
        startAt: "2026-12-20T09:00:00.000Z",
        endAt: "2026-12-20T10:00:00.000Z",
        allDay: false,
      }) ?? ""
    )

    expect(url.searchParams.get("dates")).toBe("20261220T090000Z/20261220T100000Z")
    expect(url.searchParams.get("text")).toBe("Team sync")
  })

  it("builds an all-day template link", () => {
    const url = new URL(
      googleCalendarUrl({
        title: "Holiday",
        notes: null,
        location: null,
        startAt: "2026-12-25T00:00:00.000Z",
        endAt: null,
        allDay: true,
      }) ?? ""
    )

    expect(url.searchParams.get("dates")).toBe("20261225/20261226")
  })
})

describe("createItemSchema", () => {
  it("requires a start time for events", () => {
    expect(createItemSchema.safeParse({ kind: "event", title: "No start" }).success).toBe(false)
    expect(
      createItemSchema.safeParse({
        kind: "event",
        title: "With start",
        startAt: "2026-12-20T09:00:00.000Z",
      }).success
    ).toBe(true)
  })

  it("rejects events that end before they start", () => {
    expect(
      createItemSchema.safeParse({
        kind: "event",
        title: "Backwards",
        startAt: "2026-12-20T10:00:00.000Z",
        endAt: "2026-12-20T09:00:00.000Z",
      }).success
    ).toBe(false)
  })
})
