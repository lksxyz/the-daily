import type { Config, Context } from "@netlify/server"

import { auth } from "./auth"

const AUTH_PATH = "/api/auth"

export default async function handler(request: Request, _context: Context): Promise<Response> {
  const { pathname } = new URL(request.url)

  if (pathname === AUTH_PATH || pathname.startsWith(`${AUTH_PATH}/`)) {
    return auth.handler(request)
  }

  return new Response("Not found", { status: 404 })
}

export const config: Config = {
  path: "/api/*",
}
