-- A blueprint with a comment couldn't be deleted: the comment still pointed at it.

alter table public.comments
  drop constraint comments__blueprint_id_fkey,
  add constraint comments__blueprint_id_fkey
    foreign key (blueprint_id) references public.blueprints (id)
    on update cascade on delete cascade;
