// Stands in for Supabase Auth: password sign-in for the accounts in seed.sql.
import { createHmac } from "node:crypto";

import { ada, bob, PASSWORD, SECRET_KEY } from "./accounts.ts";
import type { Caller } from "./database.ts";

const HOUR = 3600;
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (content: string) =>
  createHmac("sha256", SECRET_KEY).update(content).digest("base64url");

const issue = (sub: string) => {
  const exp = Math.floor(Date.now() / 1000) + HOUR;
  const content = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub, exp, role: "authenticated" })}`;
  return `${content}.${sign(content)}`;
};

/** Who a request comes from, by its token, else by its key. */
export const callerOf = (request: Request): Caller => {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  const [head = "", payload = "", signature = ""] = (token ?? "").split(".");
  if (signature && signature === sign(`${head}.${payload}`)) {
    const { sub } = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    ) as { sub: string };
    return { role: "authenticated", uid: sub };
  }
  const secret = request.headers.get("apikey") === SECRET_KEY;
  return { role: secret ? "service_role" : "anon", uid: "" };
};

const userOf = (account: typeof ada) => ({
  ...account,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: {},
  identities: [],
  created_at: "2026-01-01T00:00:00Z",
});

export const auth = async (request: Request): Promise<Response> => {
  const { pathname } = new URL(request.url);
  const accounts = [ada, bob];
  if (pathname.endsWith("/logout")) {
    return new Response(null, { status: 204 });
  }
  if (pathname.endsWith("/user")) {
    const { uid } = callerOf(request);
    const account = accounts.find(({ id }) => id === uid);
    return account
      ? Response.json(userOf(account))
      : Response.json({ msg: "Invalid token" }, { status: 401 });
  }
  const { email, password } = (await request.json()) as {
    email?: string;
    password?: string;
  };
  const account = accounts.find((known) => known.email === email);
  if (!account || password !== PASSWORD) {
    return Response.json(
      { code: "invalid_credentials", msg: "Invalid login credentials" },
      { status: 400 }
    );
  }
  return Response.json({
    access_token: issue(account.id),
    token_type: "bearer",
    expires_in: HOUR,
    expires_at: Math.floor(Date.now() / 1000) + HOUR,
    refresh_token: "test-refresh-token",
    user: userOf(account),
  });
};
