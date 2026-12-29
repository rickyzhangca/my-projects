-- The live project's public schema, read from it on 2026-12-29 (after
-- 20261229154211_restrict_row_access), plus the migrations since. Only the tests use this copy: change the
-- live schema with a migration, then update it here.

create type public.background as enum ('minimal', 'refined-concrete', 'foundation', 'nauvis', 'vulcanus', 'fulgora', 'gleba', 'aquilo', 'space', 'space-nauvis', 'space-vulcanus', 'space-fulgora', 'space-gleba', 'space-aquilo');

create type public.type as enum ('blueprint', 'blueprint_book', 'deconstruction_planner', 'upgrade_planner');

create table public.blueprint_tags (
  "blueprint_id" uuid default gen_random_uuid() not null,
  "tag_id" uuid default gen_random_uuid() not null,
  "tagged_at" timestamp with time zone default now() not null,
  "user_id" uuid default auth.uid() not null,
  "id" uuid default gen_random_uuid() not null,
  "is_main_tag" boolean default false not null
);

create table public.blueprints (
  "id" uuid default gen_random_uuid() not null,
  "user_id" uuid default auth.uid(),
  "title" text not null,
  "description" text default ''::text not null,
  "blueprint_string" text not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "is_public" boolean default true not null,
  "_dep" uuid,
  "image_url" text default ''::text not null,
  "title_description_tsv" tsvector generated always as (setweight(to_tsvector('english'::regconfig, COALESCE(title, ''::text)), 'A'::"char") || setweight(to_tsvector('english'::regconfig, COALESCE(description, ''::text)), 'B'::"char")) stored,
  "game_version" text default ''::text not null,
  "components" text[] default '{}'::text[] not null,
  "type" public.type default 'blueprint'::type not null,
  "meta" text[] default '{}'::text[] not null,
  "copy_count" bigint default '0'::bigint not null,
  "remixed_from_url" text,
  "remixed_from_title" text,
  "image_original_width" integer,
  "background" public.background,
  "fpsr_background" jsonb
);

create table public.collection_blueprints (
  "collection_id" uuid default gen_random_uuid() not null,
  "blueprint_id" uuid default gen_random_uuid() not null,
  "collected_at" timestamp with time zone default now() not null,
  "user_id" uuid default auth.uid() not null
);

create table public.collections (
  "id" uuid default gen_random_uuid() not null,
  "user_id" uuid default auth.uid() not null,
  "title" text not null,
  "description" text default ''::text not null,
  "created_at" timestamp with time zone default now() not null,
  "is_public" boolean default true not null
);

create table public.comments (
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone,
  "parent_comment_id" uuid,
  "blueprint_id" uuid not null,
  "user_id" uuid not null,
  "content" text default ''::text not null,
  "is_deleted" boolean default false not null,
  "is_hidden" boolean default false not null
);

create table public.likes (
  "user_id" uuid default auth.uid() not null,
  "blueprint_id" uuid default gen_random_uuid() not null,
  "liked_at" timestamp with time zone default now() not null,
  "id" uuid default gen_random_uuid() not null
);

create table public.tags (
  "id" uuid default gen_random_uuid() not null,
  "name" text not null,
  "created_at" timestamp with time zone default now() not null,
  "tag_group" text default ''::text not null
);

create table public.user_profiles (
  "user_id" uuid default gen_random_uuid() not null,
  "handle" text not null,
  "color" text default ''::text not null,
  "new_feature" text default ''::text not null
);

alter table public.blueprint_tags add constraint blueprint_tags_pkey PRIMARY KEY (id);

alter table public.blueprints add constraint blueprints_pkey PRIMARY KEY (id);

alter table public.collections add constraint collections_pkey PRIMARY KEY (id);

alter table public.comments add constraint comments__pkey PRIMARY KEY (id);

alter table public.likes add constraint likes_pkey PRIMARY KEY (id);

alter table public.tags add constraint tags_pkey PRIMARY KEY (id);

alter table public.user_profiles add constraint user_profile_pkey PRIMARY KEY (user_id);

alter table public.blueprints add constraint blueprints_id_key UNIQUE (id);

alter table public.comments add constraint comments__id_key UNIQUE (id);

alter table public.tags add constraint tags_name_key UNIQUE (name);

alter table public.user_profiles add constraint user_profile_handle_key UNIQUE (handle);

alter table public.blueprints add constraint blueprints_fpsr_background_is_object CHECK (((fpsr_background IS NULL) OR ((jsonb_typeof(fpsr_background) = 'object'::text) AND (fpsr_background ? 'type'::text))));

alter table public.blueprint_tags add constraint blueprint_tags_blueprint_id_fkey FOREIGN KEY (blueprint_id) REFERENCES blueprints(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.blueprint_tags add constraint blueprint_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES tags(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.blueprint_tags add constraint blueprint_tags_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

alter table public.blueprints add constraint blueprints_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.blueprints add constraint blueprints_user_id_fkey1 FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

alter table public.collection_blueprints add constraint collection_blueprints_blueprint_id_fkey FOREIGN KEY (blueprint_id) REFERENCES blueprints(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.collection_blueprints add constraint collection_blueprints_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES collections(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.collection_blueprints add constraint collection_blueprints_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.collections add constraint collections_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.comments add constraint comments__blueprint_id_fkey FOREIGN KEY (blueprint_id) REFERENCES blueprints(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.comments add constraint comments__parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES comments(id);

alter table public.comments add constraint comments__user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE;

alter table public.likes add constraint likes_blueprint_id_fkey FOREIGN KEY (blueprint_id) REFERENCES blueprints(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.likes add constraint likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

alter table public.user_profiles add constraint user_profile_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE INDEX blueprints_title_description_tsv_idx ON public.blueprints USING gin (title_description_tsv);

create view public.blueprint_card as
 SELECT blueprints.id,
    blueprints.title,
    blueprints.image_url,
    blueprints.user_id,
    blueprints.type,
    blueprints.created_at,
    blueprints.updated_at,
    blueprints.is_public,
    blueprints.game_version,
    blueprints.meta,
    blueprints.title_description_tsv,
    blueprints.image_original_width,
    blueprints.background,
    blueprints.fpsr_background,
    up.handle AS user_handle,
    up.color AS user_color,
    (count(likes.id))::integer AS like_count,
    main_tag.id AS main_tag_id,
    main_tag.name AS main_tag_name,
    (EXISTS ( SELECT 1
           FROM likes current_user_like
          WHERE ((current_user_like.blueprint_id = blueprints.id) AND (current_user_like.user_id = auth.uid())))) AS liked_by_current_user,
    ( SELECT current_user_like.liked_at
           FROM likes current_user_like
          WHERE ((current_user_like.blueprint_id = blueprints.id) AND (current_user_like.user_id = auth.uid()))) AS liked_by_current_user_at,
    now() AS data_fetched_at
   FROM ((((blueprints
     LEFT JOIN likes ON ((blueprints.id = likes.blueprint_id)))
     LEFT JOIN blueprint_tags main_tag_link ON (((blueprints.id = main_tag_link.blueprint_id) AND (main_tag_link.is_main_tag = true))))
     LEFT JOIN tags main_tag ON ((main_tag_link.tag_id = main_tag.id)))
     LEFT JOIN user_profiles up ON ((blueprints.user_id = up.user_id)))
  WHERE ((blueprints.is_public = true) OR (blueprints.user_id = auth.uid()))
  GROUP BY blueprints.id, up.handle, up.color, main_tag.id, main_tag.name;

create view public.blueprint_details as
 SELECT blueprints.id,
    blueprints.user_id,
    blueprints.title,
    blueprints.description,
    blueprints.blueprint_string,
    blueprints.created_at,
    blueprints.updated_at,
    blueprints.is_public,
    blueprints._dep,
    blueprints.image_url,
    blueprints.title_description_tsv,
    blueprints.game_version,
    blueprints.components,
    blueprints.type,
    blueprints.meta,
    blueprints.copy_count,
    blueprints.remixed_from_url,
    blueprints.remixed_from_title,
    blueprints.image_original_width,
    blueprints.background,
    blueprints.fpsr_background,
    user_profiles.handle AS user_handle,
    (count(DISTINCT likes.user_id))::integer AS like_count,
    (count(DISTINCT collection_blueprints.collection_id))::integer AS collection_count,
    (EXISTS ( SELECT 1
           FROM likes current_user_like
          WHERE ((current_user_like.blueprint_id = blueprints.id) AND (current_user_like.user_id = auth.uid())))) AS liked_by_current_user,
    (EXISTS ( SELECT 1
           FROM (collection_blueprints cb
             JOIN collections c ON ((c.id = cb.collection_id)))
          WHERE ((cb.blueprint_id = blueprints.id) AND (c.user_id = auth.uid())))) AS collected_by_current_user,
    ( SELECT cb.collected_at
           FROM (collection_blueprints cb
             JOIN collections c ON ((c.id = cb.collection_id)))
          WHERE ((cb.blueprint_id = blueprints.id) AND (c.user_id = auth.uid()))
          ORDER BY cb.collected_at DESC
         LIMIT 1) AS collected_by_current_user_at,
    COALESCE(array_agg(DISTINCT jsonb_build_object('id', tags.id, 'name', tags.name)) FILTER (WHERE (tags.id IS NOT NULL)), ARRAY[]::jsonb[]) AS tags,
    now() AS data_fetched_at
   FROM (((((blueprints
     LEFT JOIN user_profiles ON ((blueprints.user_id = user_profiles.user_id)))
     LEFT JOIN likes ON ((blueprints.id = likes.blueprint_id)))
     LEFT JOIN collection_blueprints ON ((blueprints.id = collection_blueprints.blueprint_id)))
     LEFT JOIN blueprint_tags ON ((blueprints.id = blueprint_tags.blueprint_id)))
     LEFT JOIN tags ON ((blueprint_tags.tag_id = tags.id)))
  WHERE ((blueprints.is_public = true) OR (blueprints.user_id = auth.uid()))
  GROUP BY blueprints.id, blueprints.game_version, user_profiles.handle;

create view public.collection_blueprint_cards as
 SELECT cb.collection_id,
    cb.collected_at,
    bc.id AS blueprint_id,
    bc.title,
    bc.image_url,
    bc.created_at,
    bc.updated_at,
    bc.data_fetched_at,
    bc.user_id AS blueprint_user_id,
    bc.like_count,
    bc.liked_by_current_user,
    bc.liked_by_current_user_at,
    bc.main_tag_id,
    bc.main_tag_name,
    bc.is_public,
    bc.type,
    bc.game_version,
    bc.meta,
    bc.image_original_width,
    bc.background,
    bc.fpsr_background,
    c.title AS collection_title,
    c.description AS collection_description,
    c.is_public AS collection_is_public,
    c.user_id AS collection_user_id,
    up.handle AS blueprint_user_handle,
    up.color AS blueprint_user_color,
    cup.handle AS collection_user_handle
   FROM ((((collection_blueprints cb
     JOIN blueprint_card bc ON ((bc.id = cb.blueprint_id)))
     JOIN collections c ON ((c.id = cb.collection_id)))
     LEFT JOIN user_profiles up ON ((up.user_id = bc.user_id)))
     LEFT JOIN user_profiles cup ON ((cup.user_id = c.user_id)));

create view public.my_blueprint_cards as
 SELECT blueprint_card.id,
    blueprint_card.title,
    blueprint_card.image_url,
    blueprint_card.user_id,
    blueprint_card.type,
    blueprint_card.created_at,
    blueprint_card.updated_at,
    blueprint_card.is_public,
    blueprint_card.game_version,
    blueprint_card.meta,
    blueprint_card.title_description_tsv,
    blueprint_card.image_original_width,
    blueprint_card.background,
    blueprint_card.fpsr_background,
    blueprint_card.user_handle,
    blueprint_card.user_color,
    blueprint_card.like_count,
    blueprint_card.main_tag_id,
    blueprint_card.main_tag_name,
    blueprint_card.liked_by_current_user,
    blueprint_card.liked_by_current_user_at,
    blueprint_card.data_fetched_at
   FROM blueprint_card
  WHERE (blueprint_card.user_id = auth.uid());

create view public.my_liked_blueprint_cards as
 SELECT blueprint_card.id,
    blueprint_card.title,
    blueprint_card.image_url,
    blueprint_card.user_id,
    blueprint_card.type,
    blueprint_card.created_at,
    blueprint_card.updated_at,
    blueprint_card.is_public,
    blueprint_card.game_version,
    blueprint_card.meta,
    blueprint_card.title_description_tsv,
    blueprint_card.image_original_width,
    blueprint_card.background,
    blueprint_card.fpsr_background,
    blueprint_card.user_handle,
    blueprint_card.user_color,
    blueprint_card.like_count,
    blueprint_card.main_tag_id,
    blueprint_card.main_tag_name,
    blueprint_card.liked_by_current_user,
    blueprint_card.liked_by_current_user_at,
    blueprint_card.data_fetched_at,
    likes.liked_at
   FROM (blueprint_card
     JOIN likes ON (((blueprint_card.id = likes.blueprint_id) AND (likes.user_id = auth.uid()))));

CREATE OR REPLACE FUNCTION public.get_user_blueprint_stats(user_id uuid)
 RETURNS json
 LANGUAGE plpgsql
AS $function$declare
  result json;
begin
  select json_build_object(
    'total_likes', coalesce(sum(l.like_count), 0),
    'total_copies', coalesce(sum(b.copy_count), 0),
    'total_collections', coalesce(sum(c.collection_count), 0)
  ) into result
  from blueprints b
  left join (
    select blueprint_id, count(*) as like_count 
    from likes 
    group by blueprint_id
  ) l on b.id = l.blueprint_id
  left join (
    select blueprint_id, count(*) as collection_count 
    from collection_blueprints 
    group by blueprint_id
  ) c on b.id = c.blueprint_id
  where b.user_id = get_user_blueprint_stats.user_id;

  return result;
end;$function$;

CREATE OR REPLACE FUNCTION public.increment_blueprint_copy_count(blueprint_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$begin
  update blueprints 
  set copy_count = coalesce(copy_count, 0) + 1
  where id = blueprint_id;
end;$function$;

alter table public.user_profiles enable row level security;

alter table public.likes enable row level security;

alter table public.blueprints enable row level security;

alter table public.comments enable row level security;

alter table public.tags enable row level security;

alter table public.blueprint_tags enable row level security;

alter table public.collections enable row level security;

alter table public.collection_blueprints enable row level security;

create policy "Enable read access for all users" on public.user_profiles
  for select to public
  using (true);

create policy "Enable update for users based on email" on public.user_profiles
  for update to public
  using ((( SELECT auth.uid() AS uid) = user_id))
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Insert your own" on public.user_profiles
  for insert to authenticated
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable delete for users based on user_id" on public.likes
  for delete to public
  using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable read access for all users" on public.likes
  for select to public
  using (true);

create policy "Insert your own" on public.likes
  for insert to authenticated
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable delete for users based on user_id" on public.blueprints
  for delete to public
  using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable update for users based on user_id" on public.blueprints
  for update to public
  using (( SELECT (auth.uid() = blueprints.user_id)))
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Insert your own" on public.blueprints
  for insert to authenticated
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Read public blueprints and your own" on public.blueprints
  for select to public
  using ((is_public OR (( SELECT auth.uid() AS uid) = user_id)));

create policy "Enable delete for users based on user_id" on public.comments
  for delete to public
  using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable read access for all users" on public.comments
  for select to public
  using (true);

create policy "Enable update for users based on user_id" on public.comments
  for update to public
  using (( SELECT (auth.uid() = comments.user_id)))
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Insert your own" on public.comments
  for insert to authenticated
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable read access for all users" on public.tags
  for select to public
  using (true);

create policy "Enable delete for users based on user_id" on public.blueprint_tags
  for delete to public
  using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable read access for all users" on public.blueprint_tags
  for select to public
  using (true);

create policy "Insert on your own blueprints" on public.blueprint_tags
  for insert to authenticated
  with check (((( SELECT auth.uid() AS uid) = user_id) AND (EXISTS ( SELECT 1
   FROM blueprints b
  WHERE ((b.id = blueprint_tags.blueprint_id) AND (b.user_id = ( SELECT auth.uid() AS uid)))))));

create policy "Enable delete for users based on user_id" on public.collections
  for delete to public
  using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable read access for all users" on public.collections
  for select to public
  using (true);

create policy "Insert your own" on public.collections
  for insert to authenticated
  with check ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable delete for users based on user_id" on public.collection_blueprints
  for delete to public
  using ((( SELECT auth.uid() AS uid) = user_id));

create policy "Enable read access for all users" on public.collection_blueprints
  for select to public
  using (true);

create policy "Insert into your own collections" on public.collection_blueprints
  for insert to authenticated
  with check (((( SELECT auth.uid() AS uid) = user_id) AND (EXISTS ( SELECT 1
   FROM collections c
  WHERE ((c.id = collection_blueprints.collection_id) AND (c.user_id = ( SELECT auth.uid() AS uid)))))));

alter view public.blueprint_card set (security_invoker = true);
alter view public.blueprint_details set (security_invoker = true);
alter view public.collection_blueprint_cards set (security_invoker = true);
alter view public.my_blueprint_cards set (security_invoker = true);
alter view public.my_liked_blueprint_cards set (security_invoker = true);

alter function public.get_user_blueprint_stats(uuid)
  set search_path = public, pg_temp;
alter function public.increment_blueprint_copy_count(uuid)
  set search_path = public, pg_temp;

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

create function public.clear_deleted_comment() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.content := '';
  return new;
end;
$$;

create trigger clear_deleted_comment
  before insert or update on public.comments
  for each row when (new.is_deleted)
  execute function public.clear_deleted_comment();

grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
