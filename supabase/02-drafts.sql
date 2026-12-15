create table public.taa_draft_games (
 id text primary key, title text not null, studio text not null,
 cover text not null check (cover like 'data:image/webp;base64,%')
);
create table public.taa_draft_slots (
 category smallint not null check(category between 0 and 15),
 position smallint not null check(position between 1 and 5),
 game text not null references public.taa_draft_games(id),
 primary key(category,position), unique(game,category)
);
alter table public.taa_draft_games enable row level security;
alter table public.taa_draft_slots enable row level security;
revoke all on public.taa_draft_games, public.taa_draft_slots from public,anon,authenticated;
grant select on public.taa_draft_games, public.taa_draft_slots to authenticated;
create policy host_read_games on public.taa_draft_games for select to authenticated using ((select public.taa_is_host()));
create policy host_read_slots on public.taa_draft_slots for select to authenticated using ((select public.taa_is_host()));
