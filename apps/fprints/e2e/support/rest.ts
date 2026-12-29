// Stands in for PostgREST: reads and writes the test database as the caller.
import type { PGlite, Transaction } from "@electric-sql/pglite";

import { runAs } from "./database.ts";
import type { Caller } from "./database.ts";
import { columns, ident, literal, page, where } from "./rest-query.ts";

type Row = Record<string, unknown>;

const STATUS: Record<string, number> = { "23503": 409, "23505": 409 };

const write = (request: Request, table: string, body: unknown) => {
  const { searchParams } = new URL(request.url);
  const target = `public.${ident(table)}`;
  if (request.method === "DELETE") {
    return `delete from ${target} t${where(searchParams)}`;
  }
  const rows = (Array.isArray(body) ? body : [body]) as Row[];
  const names = [...new Set(rows.flatMap((row) => Object.keys(row)))]
    .map(ident)
    .join(", ");
  const values = `select ${names} from json_populate_recordset(null::${target}, ${literal(JSON.stringify(rows))})`;
  return request.method === "PATCH"
    ? `update ${target} t set (${names}) = (${values})${where(searchParams)}`
    : `insert into ${target} as t (${names}) ${values}`;
};

const select = async (
  tx: Transaction,
  request: Request,
  table: string
): Promise<{ rows: Row[]; total?: number }> => {
  const { searchParams } = new URL(request.url);
  const from = `from public.${ident(table)} t${where(searchParams)}`;
  const { rows } = await tx.query<{ row: Row }>(
    `select row_to_json(r) as row from (select ${columns(searchParams)} ${from}${page(searchParams)}) r`
  );
  const counted = request.headers.get("prefer")?.includes("count=exact");
  const count = counted
    ? await tx.query<{ count: number }>(`select count(*)::int as count ${from}`)
    : undefined;
  return { rows: rows.map(({ row }) => row), total: count?.rows[0]?.count };
};

const answer = (request: Request, rows: Row[], total?: number) => {
  const headers = {
    "Content-Type": "application/json",
    "Content-Range": `0-${Math.max(0, rows.length - 1)}/${total ?? "*"}`,
  };
  if (request.method === "HEAD") {
    return new Response(null, { headers });
  }
  if (!request.headers.get("accept")?.includes("vnd.pgrst.object")) {
    return Response.json(rows, { headers });
  }
  return rows.length === 1
    ? Response.json(rows[0], { headers })
    : Response.json(
        { code: "PGRST116", message: "Not one row" },
        { status: 406 }
      );
};

export const rest = async (
  db: PGlite,
  caller: Caller,
  request: Request
): Promise<Response> => {
  const { pathname } = new URL(request.url);
  const name = pathname.replace("/rest/v1/", "");
  const reads = request.method === "GET" || request.method === "HEAD";
  const body: unknown = request.body ? await request.json() : {};
  try {
    return await runAs(db, caller, async (tx) => {
      if (reads) {
        const { rows, total } = await select(tx, request, name);
        return answer(request, rows, total);
      }
      if (name.startsWith("rpc/")) {
        const args = Object.entries(body as Row)
          .map(([key, value]) => `${ident(key)} := ${literal(String(value))}`)
          .join(", ");
        const { rows } = await tx.query<{ result: unknown }>(
          `select public.${ident(name.slice(4))}(${args}) as result`
        );
        return Response.json(rows[0]?.result ?? null);
      }
      const returned = request.headers
        .get("prefer")
        ?.includes("return=representation");
      const sql = write(request, name, body);
      if (!returned) {
        await tx.query(sql);
        return new Response(null, { status: 204 });
      }
      const { rows } = await tx.query<{ row: Row }>(
        `${sql} returning row_to_json(t) as row`
      );
      return answer(
        request,
        rows.map(({ row }) => row)
      );
    });
  } catch (error) {
    const { code = "", message } = error as Error & { code?: string };
    const denied = caller.role === "anon" ? 401 : 403;
    const status = code === "42501" ? denied : (STATUS[code] ?? 400);
    return Response.json({ code, message }, { status });
  }
};
