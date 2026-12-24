-- Each account has one versioned list per award. Notes never appear in totals.
create table taa_editor.nominations (
 member uuid references auth.users(id) on delete cascade,
 category int check (category between 0 and 15),
 entries jsonb not null check(jsonb_typeof(entries)='array' and jsonb_array_length(entries)<=5),
 version uuid not null default gen_random_uuid(),
 primary key(member,category)
);
alter table taa_editor.nominations enable row level security;
revoke all on taa_editor.nominations from public,anon,authenticated;

create function taa_editor.nominate(action text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 who uuid:=taa_private.discord_member(); cat int; current_list taa_editor.nominations;
 games jsonb; item jsonb; slot int; title text; memo text; moment timestamptz;
begin
 if who is null then raise insufficient_privilege; end if;
 if action='totals' then
   if not taa_private.taa_is_host() then raise insufficient_privilege; end if;
   return coalesce((select jsonb_agg(t order by t.category,t.total desc,t.game) from (
     select n.category,min(g->>'title') game,count(*) total
     from taa_editor.nominations n, jsonb_array_elements(n.entries) g
     group by n.category,lower(g->>'title')) t),'[]');
 elsif action in ('add','edit','remove') then
   cat:=(p->>'category')::int;
   if cat is null or cat not between 0 and 15 then raise exception 'invalid'; end if;
   insert into taa_editor.nominations(member,category,entries) values(who,cat,'[]') on conflict do nothing;
   select * into current_list from taa_editor.nominations where member=who and category=cat for update;
   games:=current_list.entries;
   if (p->>'version') is distinct from current_list.version::text and
     (p->>'version' is not null or games<>'[]') then raise exception 'stale'; end if;
   slot:=(p->>'slot')::int;
   if action<>'add' and (slot is null or slot<0 or slot>=jsonb_array_length(games)) then raise exception 'invalid'; end if;
   if action='remove' then games:=games-slot;
   else
     title:=trim(regexp_replace(p->>'title','[[:space:]]+',' ','g'));
     memo:=trim(coalesce(p->>'memo',''));
     if coalesce(length(title),0) not between 1 and 110 or length(memo)>280 then raise exception 'invalid'; end if;
     if action='add' then
       if jsonb_array_length(games)>=5 then raise exception 'full'; end if;
       moment:=now();slot:=jsonb_array_length(games);
     else moment:=(games->slot->>'added')::timestamptz;
     end if;
     if exists(select 1 from jsonb_array_elements(games) with ordinality a(g,k)
       where k<>slot+1 and lower(g->>'title')=lower(title)) then raise exception 'duplicate'; end if;
     item:=jsonb_build_object('title',title,'memo',memo,'added',moment);
     games:=jsonb_set(games,array[slot::text],item,true);
   end if;
   update taa_editor.nominations set entries=games,version=gen_random_uuid() where member=who and category=cat;
 elsif action is distinct from 'mine' then raise exception 'invalid';
 end if;
 return jsonb_build_object('host',taa_private.taa_is_host(),'lists',
   (select coalesce(jsonb_object_agg(category,jsonb_build_object('entries',entries,'version',version)),'{}')
     from taa_editor.nominations where member=who));
end $$;
create function public.taa_nominations_2027(action text,p jsonb default '{}') returns jsonb
 language sql security invoker set search_path='' as $$ select taa_editor.nominate(action,p) $$;
revoke all on function taa_editor.nominate(text,jsonb),public.taa_nominations_2027(text,jsonb) from public,anon;
grant execute on function taa_editor.nominate(text,jsonb),public.taa_nominations_2027(text,jsonb) to authenticated;
