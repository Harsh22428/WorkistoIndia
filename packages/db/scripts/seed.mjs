import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");
for (const candidate of [".env.local", ".env"]) {
  const p = resolve(repoRoot, candidate);
  if (existsSync(p)) {
    dotenv.config({ path: p });
    break;
  }
}

const url = process.env.SUPABASE_DB_URL;
if (!url) { console.error("SUPABASE_DB_URL not set in .env.local or .env"); process.exit(1); }

const sql = readFileSync(resolve(here, "../seed.sql"), "utf8");
const client = new pg.Client({
  connectionString: url,
  ssl: { rejectUnauthorized: false },
});
await client.connect();
try {
  await client.query(sql);
  console.log("✓ seed complete");
} finally {
  await client.end();
}
