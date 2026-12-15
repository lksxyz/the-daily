import { randomUUID } from "node:crypto"

import { db, todos } from "../../../packages/db/src/index.ts"
import { and, eq } from "drizzle-orm"

import { HttpError, optionalString, requireString } from "../lib/http.ts"
import { todayIn } from "../lib/time.ts"

type TodoRow = typeof todos.$inferSelect

export type TodoView = {
  id: string
  title: string
  note: string | null
  completedAt: string | null
  missed: boolean
}

function toView(row: TodoRow, today: string): TodoView {
  return {
    id: row.id,
    title: row.title,
    note: row.note,
    completedAt: row.completedAt?.toISOString() ?? null,
    missed: row.day < today && !row.completedAt,
  }
}

export async function listTodos(userId: string, day: string, today: string): Promise<TodoView[]> {
  const rows = await db
    .select()
    .from(todos)
    .where(and(eq(todos.userId, userId), eq(todos.day, day)))
    .orderBy(todos.createdAt)

  return rows.map((row) => toView(row, today))
}

export async function createTodo(
  userId: string,
  timeZone: string,
  input: Record<string, unknown>
): Promise<TodoView> {
  const title = requireString(input.title, "title")
  const note = optionalString(input.note, "note")
  const today = todayIn(timeZone)

  const [row] = await db
    .insert(todos)
    .values({
      id: randomUUID(),
      userId,
      day: today,
      title,
      note: note ?? null,
    })
    .returning()

  if (!row) {
    throw new HttpError(500, "Todo could not be created")
  }

  return toView(row, today)
}

async function getTodo(userId: string, id: string): Promise<TodoRow> {
  const [row] = await db
    .select()
    .from(todos)
    .where(and(eq(todos.id, id), eq(todos.userId, userId)))
    .limit(1)

  if (!row) {
    throw new HttpError(404, "Todo not found")
  }

  return row
}

export async function updateTodo(
  userId: string,
  id: string,
  timeZone: string,
  input: Record<string, unknown>
): Promise<TodoView> {
  const today = todayIn(timeZone)
  const row = await getTodo(userId, id)

  if (row.day !== today) {
    throw new HttpError(403, "Past Days are read-only")
  }

  const patch: Partial<typeof todos.$inferInsert> = { updatedAt: new Date() }

  if (input.title !== undefined) {
    patch.title = requireString(input.title, "title")
  }

  if (input.note !== undefined) {
    patch.note = optionalString(input.note, "note") ?? null
  }

  if (input.completed !== undefined) {
    if (typeof input.completed !== "boolean") {
      throw new HttpError(400, "completed must be a boolean")
    }

    patch.completedAt = input.completed ? new Date() : null
  }

  const [updated] = await db.update(todos).set(patch).where(eq(todos.id, row.id)).returning()

  if (!updated) {
    throw new HttpError(500, "Todo could not be updated")
  }

  return toView(updated, today)
}

export async function deleteTodo(userId: string, id: string, timeZone: string): Promise<void> {
  const today = todayIn(timeZone)
  const row = await getTodo(userId, id)

  if (row.day !== today) {
    throw new HttpError(403, "Past Days are read-only")
  }

  await db.delete(todos).where(eq(todos.id, row.id))
}
