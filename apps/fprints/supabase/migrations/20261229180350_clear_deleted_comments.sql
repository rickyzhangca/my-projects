-- Deleting a comment only marks the row, which keeps its replies in place, but
-- its text could still be read through the REST API. Now the text goes too.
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

update public.comments set content = '' where is_deleted and content <> '';
