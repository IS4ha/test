import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

const here = import.meta.dirname;
const PORT = 54329;

export function startPostgres(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  execFileSync("bash", [path.join(here, "postgres.sh"), `/tmp/supertaxi-test-db-${PORT}`, String(PORT)], { stdio: "inherit" });
  return `postgres://postgres@127.0.0.1:${PORT}/postgres`;
}

/** A new, empty database with every migration applied. `signIn` puts a real sign-in service in place first. */
export async function freshDatabase(name: string, signIn?: (sql: postgres.Sql, url: URL) => Promise<void>) {
  const root = startPostgres();
  const admin = postgres(root, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${name} with (force)`);
  await admin.unsafe(`create database ${name}`);
  await admin.end();
  const url = new URL(root);
  url.pathname = `/${name}`;
  const sql = postgres(url.toString(), { max: 10, onnotice: () => {} });
  const migrations = path.resolve(here, "../../../supabase/migrations");
  await sql.unsafe(readFileSync(path.join(here, "supabase-roles.sql"), "utf8"));
  if (signIn) await signIn(sql, url);
  else await sql.unsafe("create table auth.users (id uuid primary key default gen_random_uuid(), email text unique)");
  const files = [...readdirSync(migrations).sort().map((f) => path.join(migrations, f))];
  for (const file of files) await sql.unsafe(readFileSync(file, "utf8"));
  return { sql, url: url.toString() };
}
