create table public.taa_preview_votes (
 voter uuid not null default auth.uid() references auth.users(id) on delete cascade,
 category smallint not null,
 game text not null,
 primary key(voter,category),
 foreign key(game,category) references public.taa_draft_slots(game,category) on delete cascade
);
alter table public.taa_preview_votes enable row level security;
revoke all on public.taa_preview_votes from public, anon, authenticated;
grant select,insert,update,delete on public.taa_preview_votes to authenticated;
create policy host_preview_votes on public.taa_preview_votes for all to authenticated
 using ((select public.taa_is_host()) and voter=(select auth.uid()))
 with check ((select public.taa_is_host()) and voter=(select auth.uid()));
