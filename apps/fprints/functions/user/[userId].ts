// Cloudflare Pages Function: a user's page, as functions/blueprint does it.
import { filledShell, shell } from "../../edge/shell.ts";
import { isId, readRows } from "../../edge/supabase.ts";
import type { Context } from "../../edge/supabase.ts";
import { userBody, userHead } from "../../edge/user-page.ts";
import type { User, UserBlueprint } from "../../edge/user-page.ts";

export const onRequest = async ({ params, env, request }: Context) => {
  const id = params.userId;
  if (!isId(id)) {
    return await shell(env, request, 404);
  }

  let user: User | undefined;
  let blueprints: UserBlueprint[];
  try {
    [[user], blueprints] = await Promise.all([
      readRows<User>(
        env,
        `user_profiles?user_id=eq.${id}&select=user_id,handle`
      ),
      readRows<UserBlueprint>(
        env,
        `blueprints?user_id=eq.${id}&is_public=eq.true&select=id,title&order=updated_at.desc&limit=200`
      ),
    ]);
  } catch {
    return await shell(env, request);
  }
  return user === undefined
    ? await shell(env, request, 404)
    : await filledShell(env, request, {
        head: userHead(user),
        body: userBody(user, blueprints),
      });
};
