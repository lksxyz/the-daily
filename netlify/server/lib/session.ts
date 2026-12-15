import { auth } from "../auth.ts"
import { HttpError } from "./http.ts"

export async function requireUserId(request: Request): Promise<string> {
  const session = await auth.api.getSession({ headers: request.headers })

  if (!session?.user?.id) {
    throw new HttpError(401, "Unauthorized")
  }

  return session.user.id
}
