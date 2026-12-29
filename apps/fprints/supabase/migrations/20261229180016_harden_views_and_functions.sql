-- The views read tables with their owner's rights, past row level security, so
-- only their own filters kept private blueprints private. Now they read with
-- the caller's rights. They return the same rows as before.
alter view public.blueprint_card set (security_invoker = true);
alter view public.blueprint_details set (security_invoker = true);
alter view public.collection_blueprint_cards set (security_invoker = true);
alter view public.my_blueprint_cards set (security_invoker = true);
alter view public.my_liked_blueprint_cards set (security_invoker = true);

-- Neither function should find its tables through the caller's search path.
alter function public.get_user_blueprint_stats(uuid)
  set search_path = public, pg_temp;
alter function public.increment_blueprint_copy_count(uuid)
  set search_path = public, pg_temp;

-- The views join on these, and deleting a blueprint or a user looks them up.
create index blueprints_user_id_idx on public.blueprints (user_id);
create index blueprint_tags_blueprint_id_idx on public.blueprint_tags (blueprint_id);
create index blueprint_tags_tag_id_idx on public.blueprint_tags (tag_id);
create index blueprint_tags_user_id_idx on public.blueprint_tags (user_id);
create index likes_blueprint_id_idx on public.likes (blueprint_id);
create index likes_user_id_idx on public.likes (user_id);
create index comments_blueprint_id_idx on public.comments (blueprint_id);
create index comments_parent_comment_id_idx on public.comments (parent_comment_id);
create index comments_user_id_idx on public.comments (user_id);
create index collections_user_id_idx on public.collections (user_id);
create index collection_blueprints_collection_id_idx on public.collection_blueprints (collection_id);
create index collection_blueprints_blueprint_id_idx on public.collection_blueprints (blueprint_id);
create index collection_blueprints_user_id_idx on public.collection_blueprints (user_id);
