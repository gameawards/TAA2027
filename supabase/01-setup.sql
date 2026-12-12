-- Execute uma vez no SQL Editor de um projeto Supabase dedicado.
begin;
create schema if not exists taa_private;
revoke all on schema taa_private from public,anon,authenticated;
create table taa_private.host (
  singleton boolean primary key default true check (singleton),
  account uuid unique not null references auth.users(id) on delete cascade
);
create table public.taa_profiles (
  member uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  avatar smallint not null check (avatar between 0 and 4)
);
create table public.taa_trial_votes (
  voter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category smallint not null check (category between 0 and 15),
  choice smallint not null check (choice between 1 and 5),
  primary key(voter,category)
);
alter table taa_private.host enable row level security;
alter table public.taa_profiles enable row level security;
alter table public.taa_trial_votes enable row level security;
revoke all on public.taa_profiles, public.taa_trial_votes, taa_private.host from public, anon, authenticated;
grant select,insert,update on public.taa_profiles to authenticated;
grant select,insert,update,delete on public.taa_trial_votes to authenticated;
create policy own_profile on public.taa_profiles for all to authenticated
 using (member=(select auth.uid())) with check (member=(select auth.uid()));
create policy own_test_ballot on public.taa_trial_votes for all to authenticated
 using (voter=(select auth.uid())) with check (voter=(select auth.uid()));
create function public.taa_is_host() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from taa_private.host where account=auth.uid())
$$;
create function public.taa_trial_results() returns table(category smallint,choice smallint,total bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.taa_is_host() then raise insufficient_privilege; end if;
 return query select v.category,v.choice,count(*) from public.taa_trial_votes v
 group by v.category,v.choice order by v.category,v.choice;
end
$$;
revoke execute on function public.taa_is_host(),public.taa_trial_results() from public,anon;
grant execute on function public.taa_is_host(),public.taa_trial_results() to authenticated;
commit;
