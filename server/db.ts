import { Pool } from "pg"
import type { PoolConfig, QueryResult, QueryResultRow } from "pg"

function getDbConfig(): PoolConfig {
  const raw = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || ""
  const isPostgresUrl = raw.startsWith("postgresql://") || raw.startsWith("postgres://")
  if (!isPostgresUrl) {
    return { connectionString: raw }
  }
  // Parse URL manually so we can percent-encode the password.
  // pg-connection-string treats '#' in the password as a URL fragment and
  // truncates it — encoding fixes that without changing .env.
  const prefix = raw.startsWith("postgresql://") ? "postgresql://" : "postgres://"
  const lastAt = raw.lastIndexOf("@")
  if (lastAt === -1) {
    return { connectionString: raw }
  }
  const userPassPart = raw.slice(prefix.length, lastAt)
  const colonIdx = userPassPart.indexOf(":")
  const user = userPassPart.slice(0, colonIdx)
  const rawPassword = userPassPart.slice(colonIdx + 1)
  const password = rawPassword // pass directly — pool accepts it as a string, not a URL

  const hostPart = raw.slice(lastAt + 1).split("?")[0]
  const slashIdx = hostPart.indexOf("/")
  const hostAndPort = slashIdx !== -1 ? hostPart.slice(0, slashIdx) : hostPart
  const database = slashIdx !== -1 ? hostPart.slice(slashIdx + 1) : "postgres"

  const [host, portStr] = hostAndPort.split(":")
  const port = parseInt(portStr || "5432", 10)

  return {
    user,
    password,
    host,
    port,
    database,
    ssl: { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  }
}

export const pool = new Pool(getDbConfig())

pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client", err)
})

export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now()
  const res = await pool.query<T>(text, params)
  const duration = Date.now() - start
  if (process.env.DEBUG_SQL) {
    console.log("Executed SQL", { text: text.slice(0, 100), duration, rows: res.rowCount })
  }
  return res
}

export async function getClient() {
  const client = await pool.connect()
  return client
}
