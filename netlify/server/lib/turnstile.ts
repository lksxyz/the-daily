import { HttpError } from "./http.ts"

const DEFAULT_TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

export function turnstileSecretKey(): string | null {
  return process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY || null
}

export function turnstileVerifyURL(): string {
  return process.env.CLOUDFLARE_TURNSTILE_VERIFY_URL || DEFAULT_TURNSTILE_VERIFY_URL
}

function clientIp(request: Request): string | undefined {
  const connectionIp = request.headers.get("x-nf-client-connection-ip")

  if (connectionIp) {
    return connectionIp
  }

  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined
}

export async function requireTurnstile(request: Request): Promise<void> {
  const secret = turnstileSecretKey()

  if (!secret) {
    return
  }

  const token = request.headers.get("x-captcha-response")

  if (!token) {
    throw new HttpError(400, "Captcha verification required")
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  })
  const remoteIp = clientIp(request)

  if (remoteIp) {
    body.set("remoteip", remoteIp)
  }

  let response: Response

  try {
    response = await fetch(turnstileVerifyURL(), {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new HttpError(503, "Captcha service unavailable")
  }

  if (!response.ok) {
    throw new HttpError(503, "Captcha service unavailable")
  }

  const result = (await response.json().catch(() => null)) as {
    success?: boolean
    action?: string
  } | null

  if (!result?.success || result.action !== "form") {
    throw new HttpError(403, "Captcha verification failed")
  }
}
