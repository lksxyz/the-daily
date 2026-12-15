export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  })
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    throw new HttpError(400, "Invalid JSON body")
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Expected a JSON object")
  }

  return body as Record<string, unknown>
}

export function requireString(value: unknown, field: string, max = 500): string {
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} is required`)
  }

  const trimmed = value.trim()

  if (!trimmed) {
    throw new HttpError(400, `${field} is required`)
  }

  if (trimmed.length > max) {
    throw new HttpError(400, `${field} is too long`)
  }

  return trimmed
}

export function optionalString(
  value: unknown,
  field: string,
  max = 5000
): string | null | undefined {
  if (value === undefined) {
    return undefined
  }

  if (value === null) {
    return null
  }

  if (typeof value !== "string") {
    throw new HttpError(400, `${field} must be text`)
  }

  if (value.length > max) {
    throw new HttpError(400, `${field} is too long`)
  }

  const trimmed = value.trim()

  return trimmed || null
}

export function requireWeekdays(value: unknown): number[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, "weekdays must be a non-empty array")
  }

  const days = new Set<number>()

  for (const entry of value) {
    if (!Number.isInteger(entry) || entry < 1 || entry > 7) {
      throw new HttpError(400, "weekdays must contain numbers from 1 to 7")
    }

    days.add(entry)
  }

  return [...days].sort((a, b) => a - b)
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return json({ error: error.message }, error.status)
  }

  console.error(error)

  return json({ error: "Internal server error" }, 500)
}
