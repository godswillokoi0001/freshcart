import fs from "fs"
import path from "path"
import { getClient, query } from "../db"
import { seedDatabase } from "./seed"
import { ensureStorageBuckets } from "../supabase"

const MIGRATIONS_DIR = path.join(process.cwd(), "server", "migrations")

// Fallback paths for Vercel serverless environment where includeFiles may place
// files at a different location.
const MIGRATIONS_DIR_FALLBACKS = [
  path.join(process.cwd(), "migrations"),
  path.join(process.cwd(), "dist", "server", "migrations"),
  path.join(process.cwd(), "dist", "migrations"),
]

function resolveMigrationsDir(): string {
  if (fs.existsSync(MIGRATIONS_DIR)) return MIGRATIONS_DIR
  for (const fallback of MIGRATIONS_DIR_FALLBACKS) {
    if (fs.existsSync(fallback)) return fallback
  }
  return MIGRATIONS_DIR // default, will fail later with clear error
}

interface MigrationFile {
  id: string
  filePath: string
}

function listMigrations(): MigrationFile[] {
  const migrations: MigrationFile[] = []
  const dir = resolveMigrationsDir()

  if (!fs.existsSync(dir)) {
    console.warn(`⚠️ Migrations directory not found: ${dir}. Skipping migrations.`)
    return migrations
  }

  // schema.sql is the baseline schema (migration 001).
  const schemaPath = path.join(dir, "schema.sql")
  if (fs.existsSync(schemaPath)) {
    migrations.push({ id: "001_schema.sql", filePath: schemaPath })
  }

  const files = fs
    .readdirSync(dir)
    .filter((f) => /^\d{3}_.*\.sql$/.test(f) && f !== "001_schema.sql")
    .sort()

  for (const file of files) migrations.push({ id: file, filePath: path.join(dir, file) })
  return migrations
}

async function tableExists(client: any, name: string): Promise<boolean> {
  const res = await client.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1 LIMIT 1;`,
    [name]
  )
  return res.rows.length > 0
}

/**
 * Applies pending migrations in order, inside transactions, under an advisory
 * lock. Throws on any failure so startup can refuse to report readiness.
 */
export async function runMigrations(): Promise<void> {
  console.log("🚀 Running database migrations...")
  const client = await getClient()

  try {
    await client.query("SELECT pg_advisory_lock(hashtext('freshcart_migrations'));")

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        checksum TEXT,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `)

    // Legacy databases already contain the baseline schema. Record it as applied
    // instead of replaying the entire schema on every deployment.
    const appliedRes = await query("SELECT id FROM schema_migrations;")
    const applied = new Set(appliedRes.rows.map((r) => r.id))

    if (applied.size === 0 && (await tableExists(client, "profiles"))) {
      await client.query(
        "INSERT INTO schema_migrations (id, checksum) VALUES ('001_schema.sql', 'legacy-baseline') ON CONFLICT (id) DO NOTHING;"
      )
      applied.add("001_schema.sql")
      console.log("ℹ️  Existing database detected; baseline schema recorded as applied.")
    }

    for (const migration of listMigrations()) {
      if (applied.has(migration.id)) continue

      const sql = fs.readFileSync(migration.filePath, "utf-8")
      console.log(`  → applying ${migration.id}`)

      await client.query("BEGIN")
      try {
        await client.query(sql)
        const checksum = Buffer.from(sql).toString("base64").slice(0, 64)
        await client.query("INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2);", [
          migration.id,
          checksum,
        ])
        await client.query("COMMIT")
        console.log(`  ✓ ${migration.id} applied`)
      } catch (error) {
        await client.query("ROLLBACK")
        throw new Error(`Migration ${migration.id} failed: ${(error as Error).message}`)
      }
    }

    console.log("✅ Database migrations up to date.")

    // Storage buckets are best-effort but log loudly when unconfigured.
    await ensureStorageBuckets()

    // Seed only demo/dev data; production catalog seeding remains opt-in.
    await seedDatabase()
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock(hashtext('freshcart_migrations'));")
    } catch {
      // connection may already be broken; releasing the client drops the lock
    }
    client.release()
  }
}
