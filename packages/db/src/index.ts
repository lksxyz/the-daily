import { drizzle } from "drizzle-orm/netlify-db"

import * as schema from "./schema.ts"

export * from "./schema.ts"

process.env.NETLIFY_DB_DRIVER ??= "server"

export const authSchema = {
  user: schema.user,
  session: schema.session,
  account: schema.account,
  verification: schema.verification,
  rateLimit: schema.rateLimit,
}

export const db = drizzle({ schema })
