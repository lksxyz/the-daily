type TurnstileApi = {
  render(
    container: HTMLElement,
    options: {
      sitekey: string
      action: string
      execution: "execute"
      appearance: "interaction-only"
      callback: (token: string) => void
      "error-callback": () => void
      "expired-callback": () => void
      "timeout-callback": () => void
    }
  ): string
  execute(widgetId: string): void
  reset(widgetId: string): void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SITE_KEY = import.meta.env.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY || ""

let scriptPromise: Promise<TurnstileApi> | null = null
let widgetId: string | null = null
let hasExecuted = false
let pending: {
  resolve: (token: string) => void
  reject: (error: Error) => void
  timeoutId: number
} | null = null
let tokenQueue: Promise<unknown> = Promise.resolve()

function settle(token: string | null) {
  const current = pending

  if (!current) {
    return
  }

  pending = null
  window.clearTimeout(current.timeoutId)

  if (token) {
    current.resolve(token)
  } else {
    current.reject(new Error("Captcha verification failed"))
  }
}

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }

  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.turnstile) {
        resolve(window.turnstile)
      } else {
        reject(new Error("Captcha failed to load"))
      }
    }
    script.onerror = () => {
      scriptPromise = null
      reject(new Error("Captcha failed to load"))
    }
    document.head.appendChild(script)
  })

  return scriptPromise
}

async function ensureWidget(api: TurnstileApi): Promise<string> {
  if (widgetId) {
    return widgetId
  }

  const container = document.createElement("div")
  container.id = "cf-turnstile"
  container.style.position = "fixed"
  container.style.right = "0"
  container.style.bottom = "0"
  container.style.zIndex = "50"
  document.body.appendChild(container)

  widgetId = api.render(container, {
    sitekey: SITE_KEY,
    action: "form",
    execution: "execute",
    appearance: "interaction-only",
    callback: (token) => settle(token),
    "error-callback": () => settle(null),
    "expired-callback": () => settle(null),
    "timeout-callback": () => settle(null),
  })

  return widgetId
}

async function requestToken(): Promise<string | null> {
  if (!SITE_KEY) {
    return null
  }

  const api = await loadTurnstile()
  const id = await ensureWidget(api)

  if (hasExecuted) {
    api.reset(id)
  }
  hasExecuted = true

  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      if (pending?.timeoutId === timeoutId) {
        pending = null
        reject(new Error("Captcha timed out"))
      }
    }, 20_000)

    pending = { resolve, reject, timeoutId }

    try {
      api.execute(id)
    } catch {
      settle(null)
    }
  })
}

export function getTurnstileToken(): Promise<string | null> {
  const run = tokenQueue.then(requestToken, requestToken)
  tokenQueue = run.catch(() => undefined)
  return run
}
