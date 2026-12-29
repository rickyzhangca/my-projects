-- Two engineers and a few tags. Passwords are in accounts.ts.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ada@test.localhost'),
  ('00000000-0000-4000-8000-00000000000b', 'bob@test.localhost');

insert into public.user_profiles (user_id, handle, color) values
  ('00000000-0000-4000-8000-00000000000a', 'ada', '#7f1d1d'),
  ('00000000-0000-4000-8000-00000000000b', 'bob', '#1e3a8a');

insert into public.collections (user_id, title) values
  ('00000000-0000-4000-8000-00000000000a', 'My collection'),
  ('00000000-0000-4000-8000-00000000000b', 'My collection');

insert into public.tags (name, tag_group) values
  ('belts', 'logistics'), ('trains', 'logistics'), ('power', 'production');
