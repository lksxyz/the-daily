import { z } from "zod"

export const itemKindSchema = z.enum(["task", "habit", "event"])
export type ItemKind = z.infer<typeof itemKindSchema>

export interface Item {
  id: string
  kind: ItemKind
  title: string
  notes: string | null
  completed: boolean
  dueAt: string | null
  startAt: string | null
  endAt: string | null
  location: string | null
  allDay: boolean
  icsUid: string | null
  createdAt: string
  updatedAt: string
  checkins?: string[]
}

const dateValue = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date")

const nullableText = (max: number) => z.string().max(max).nullable()

export const createItemSchema = z
  .object({
    kind: itemKindSchema,
    title: z.string().trim().min(1).max(200),
    notes: nullableText(5000).optional(),
    dueAt: dateValue.nullable().optional(),
    startAt: dateValue.nullable().optional(),
    endAt: dateValue.nullable().optional(),
    location: nullableText(500).optional(),
    allDay: z.boolean().optional(),
  })
  .refine((value) => value.kind !== "event" || Boolean(value.startAt), {
    message: "Events need a start time",
    path: ["startAt"],
  })
  .refine(
    (value) =>
      !value.startAt || !value.endAt || Date.parse(value.endAt) >= Date.parse(value.startAt),
    {
      message: "Event ends before it starts",
      path: ["endAt"],
    }
  )

export type CreateItemInput = z.infer<typeof createItemSchema>

export const updateItemSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: nullableText(5000).optional(),
  completed: z.boolean().optional(),
  dueAt: dateValue.nullable().optional(),
  startAt: dateValue.nullable().optional(),
  endAt: dateValue.nullable().optional(),
  location: nullableText(500).optional(),
  allDay: z.boolean().optional(),
})

export type UpdateItemInput = z.infer<typeof updateItemSchema>

export const checkinSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
})

export const importIcsSchema = z.object({
  ics: z.string().min(1).max(1_000_000),
})
