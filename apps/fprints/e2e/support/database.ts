// The live schema and its access rules on PGlite, which is Postgres in-process.
import { readFile } from "node:fs/promises";

import { PGlite } from "@electric-sql/pglite";
import type { Transaction } from "@electric-sql/pglite";

// What Supabase sets up around the public schema.
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
`;

export interface Caller {
  role: "anon" | "authenticated" | "service_role";
  uid: string;
}

const read = async (name: string) =>
  await readFile(new URL(name, import.meta.url), "utf-8");

export const openDatabase = async () => {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  await db.exec(await read("schema.sql"));
  await db.exec(await read("seed.sql"));
  return db;
};

/** Runs as the caller, so row level security applies as it does live. */
export const runAs = async <T>(
  db: PGlite,
  { role, uid }: Caller,
  run: (tx: Transaction) => Promise<T>
) =>
  await db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [uid]);
    await tx.exec(`set local role ${role}`);
    return await run(tx);
  });
