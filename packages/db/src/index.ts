import { drizzle } from "drizzle-orm/netlify-db"

import * as schema from "./schema"

export const authSchema = {
  user: schema.user,
  session: schema.session,
  account: schema.account,
  verification: schema.verification,
}

export const db = drizzle({ schema })
