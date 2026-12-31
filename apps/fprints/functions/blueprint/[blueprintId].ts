// Cloudflare Pages Function: a blueprint's page with its own head and its content
// in the HTML, for crawlers and link previews. The app then draws over it.
import {
  BLUEPRINT_COLUMNS,
  blueprintBody,
  blueprintHead,
} from "../../edge/blueprint-page.ts";
import type { Blueprint } from "../../edge/blueprint-page.ts";
import { filledShell, shell } from "../../edge/shell.ts";
import { isId, readRows } from "../../edge/supabase.ts";
import type { Context } from "../../edge/supabase.ts";

export const onRequest = async ({ params, env, request }: Context) => {
  const id = params.blueprintId;
  if (!isId(id)) {
    return await shell(env, request, 404);
  }

  let blueprint: Blueprint | undefined;
  try {
    [blueprint] = await readRows<Blueprint>(
      env,
      `blueprint_details?id=eq.${id}&is_public=eq.true&select=${BLUEPRINT_COLUMNS}`
    );
  } catch {
    // Supabase is down or slow, which says nothing about the blueprint.
    return await shell(env, request);
  }
  return blueprint === undefined
    ? await shell(env, request, 404)
    : await filledShell(env, request, {
        head: blueprintHead(blueprint),
        body: blueprintBody(blueprint),
      });
};
