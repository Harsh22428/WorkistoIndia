import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");
// Prefer .env.local (developer machine) and fall back to .env (CI/server).
for (const candidate of [".env.local", ".env"]) {
  const p = resolve(repoRoot, candidate);
  if (existsSync(p)) {
    dotenv.config({ path: p });
    break;
  }
}

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL not set in .env.local or .env");
  process.exit(1);
}

const dir = resolve(here, "../migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const client = new pg.Client({
  connectionString: url,
  // Supabase pooler endpoints require SSL; node-postgres needs this hint.
  ssl: { rejectUnauthorized: false },
});
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS public._migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT NOW())`);
  for (const f of files) {
    const { rowCount } = await client.query("SELECT 1 FROM public._migrations WHERE name=$1", [f]);
    if (rowCount) { console.log(`↷ skip ${f}`); continue; }
    console.log(`→ apply ${f}`);
    const sql = readFileSync(join(dir, f), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO public._migrations(name) VALUES ($1)", [f]);
      await client.query("COMMIT");
      console.log(`✓ ${f}`);
    } catch (e) {
      await client.query("ROLLBACK");
      console.error(`✗ ${f}`, e);
      process.exit(1);
    }
  }
} finally {
  await client.end();
}
