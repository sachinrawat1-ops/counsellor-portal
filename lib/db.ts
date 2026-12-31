import { neon } from "@neondatabase/serverless";

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  // Neon's Vercel integration names this variable with a prefix, ending in POSTGRES_URL
  const key = Object.keys(process.env).find(
    (k) => k.endsWith("POSTGRES_URL") && !k.includes("NON_POOLING")
  );
  if (!key) throw new Error("No Postgres connection string found in environment");
  return process.env[key]!;
}

let client: ReturnType<typeof neon> | null = null;

export function db(): any {
  client ??= neon(databaseUrl());
  return client;
}

export async function audit(actor: string, action: string, detail: unknown) {
  const sql = db();
  await sql`insert into audit_log (actor, action, detail) values (${actor}, ${action}, ${JSON.stringify(detail)}::jsonb)`;
}
