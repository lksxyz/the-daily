import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { connect } from "node:net"

function localDatabaseUrl() {
  const statePath = "apps/web/.netlify/state.json"

  if (!existsSync(statePath)) {
    return null
  }

  const { dbConnectionString } = JSON.parse(readFileSync(statePath, "utf8"))

  return typeof dbConnectionString === "string" ? dbConnectionString : null
}

async function isReachable(url) {
  const { hostname, port } = new URL(url)

  return new Promise((resolve) => {
    const socket = connect({
      host: hostname === "localhost" ? "127.0.0.1" : hostname,
      port: Number(port),
    })

    socket.setTimeout(1000)
    socket.once("connect", () => {
      socket.destroy()
      resolve(true)
    })
    socket.once("error", () => {
      socket.destroy()
      resolve(false)
    })
    socket.once("timeout", () => {
      socket.destroy()
      resolve(false)
    })
  })
}

const url = localDatabaseUrl()
const env = url && (await isReachable(url)) ? { ...process.env, NETLIFY_DB_URL: url } : process.env
const result = spawnSync(
  "pnpm",
  ["--filter", "@the-daily/web", "exec", "netlify", "database", "migrations", "apply"],
  { stdio: "inherit", env }
)

process.exit(result.status ?? 1)
