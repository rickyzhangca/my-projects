-- Private blueprints could be read by anyone through the REST API, and signed-in
-- users could insert rows under another user's id. The site's own reads go
-- through views that already filter private blueprints, so they don't change.

drop policy "Enable read access for all users" on public.blueprints;
create policy "Read public blueprints and your own" on public.blueprints
  for select using (is_public or (select auth.uid()) = user_id);

drop policy "Enable insert for authenticated users only" on public.blueprints;
create policy "Insert your own" on public.blueprints
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy "Enable insert for authenticated users only" on public.user_profiles;
create policy "Insert your own" on public.user_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy "Enable insert for authenticated users only" on public.likes;
create policy "Insert your own" on public.likes
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy "Enable insert for authenticated users only" on public.comments;
create policy "Insert your own" on public.comments
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy "Enable insert for authenticated users only" on public.collections;
create policy "Insert your own" on public.collections
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Tags and collected blueprints must also hang off something the user owns.
drop policy "Enable insert for authenticated users only" on public.blueprint_tags;
create policy "Insert on your own blueprints" on public.blueprint_tags
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.blueprints b
      where b.id = blueprint_id and b.user_id = (select auth.uid())
    )
  );

drop policy "Enable insert for authenticated users only" on public.collection_blueprints;
create policy "Insert into your own collections" on public.collection_blueprints
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.collections c
      where c.id = collection_id and c.user_id = (select auth.uid())
    )
  );
