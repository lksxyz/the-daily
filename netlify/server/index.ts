import type { Config, Context } from "@netlify/server"

import { auth } from "./auth.ts"

const AUTH_PATH = "/api/auth"

export default async function handler(request: Request, _context: Context): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname === AUTH_PATH || url.pathname.startsWith(`${AUTH_PATH}/`)) {
    return auth.handler(request)
  }

  return new Response("Not found", { status: 404 })
}

export const config: Config = {
  path: "/api/*",
}
