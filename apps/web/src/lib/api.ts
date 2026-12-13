import type { CreateItemInput, Item, ItemKind, UpdateItemInput } from "@the-daily/shared/items"

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string
    } | null

    throw new Error(body?.error ?? `Request failed with ${response.status}`)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

function withBody(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }
}

export async function listItems(kind: ItemKind): Promise<Item[]> {
  const { items } = await request<{ items: Item[] }>(`/api/items?kind=${kind}`)

  return items
}

export function createItem(input: CreateItemInput): Promise<Item> {
  return request("/api/items", withBody("POST", input))
}

export function updateItem(id: string, input: UpdateItemInput): Promise<Item> {
  return request(`/api/items/${id}`, withBody("PATCH", input))
}

export function removeItem(id: string): Promise<void> {
  return request(`/api/items/${id}`, { method: "DELETE" })
}

export function setCheckin(id: string, day: string, checked: boolean): Promise<void> {
  if (checked) {
    return request(`/api/items/${id}/checkins`, withBody("POST", { day }))
  }

  return request(`/api/items/${id}/checkins/${day}`, { method: "DELETE" })
}

export function importIcs(ics: string): Promise<{ imported: number; skipped: number }> {
  return request("/api/events/import", withBody("POST", { ics }))
}
