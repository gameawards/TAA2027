-- Independent from the public ballot and from private nomination notes.
alter table taa_editor.event add column accepting boolean not null default true;
create table taa_editor.reviews (
 id uuid primary key default gen_random_uuid(),
 author uuid not null references auth.users(id) on delete cascade,
 game text not null check(length(game) between 1 and 110),
 body text not null check(length(body) between 1 and 5000),
 score numeric not null check(score between 0 and 10 and score=round(score,1)),
 signature text not null default '' check(length(signature)<=60),
 cover text check(length(cover)<=320000 and cover like 'data:image/webp;base64,UklGR%'),
 added timestamptz not null default now()
);
create index reviews_date on taa_editor.reviews(added desc,id desc);
create index reviews_author on taa_editor.reviews(author);
alter table taa_editor.reviews enable row level security;
revoke all on taa_editor.reviews from public,anon,authenticated;

-- Return only public fields, never the account or the owner's private notes.
create function taa_editor.review_page(skip_count int) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(t order by t.added desc,t.id desc),'[]') from (
   select id,game,body,score,signature,cover,added,coalesce(author=taa_private.discord_member(),false) as mine
   from taa_editor.reviews order by added desc,id desc limit 9 offset greatest(0,skip_count)
 ) t
$$;
create function public.taa_reviews_2027(skip_count int default 0) returns jsonb
language sql stable security invoker set search_path='' as $$ select taa_editor.review_page(skip_count) $$;
revoke all on function taa_editor.review_page(int),public.taa_reviews_2027(int) from public;
grant execute on function taa_editor.review_page(int),public.taa_reviews_2027(int) to anon,authenticated;
create or replace function taa_editor.nominate(action text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 who uuid:=taa_private.discord_member(); cat int; current_list taa_editor.nominations;
 games jsonb; item jsonb; slot int; title text; memo text; moment timestamptz;
begin
 if who is null then raise insufficient_privilege; end if;
 if action in ('report','collection') then
   if not taa_private.taa_is_host() then raise insufficient_privilege; end if;
   if action='collection' then
     if jsonb_typeof(p->'accepting') is distinct from 'boolean' then raise exception 'invalid'; end if;
     update taa_editor.event set accepting=(p->>'accepting')::boolean where singleton;
   end if;
   -- A list version is random per account/category. Only its rank within this export leaves the DB.
   return jsonb_build_object('accepting',(select accepting from taa_editor.event where singleton),
    'rows',coalesce((select jsonb_agg(r order by r.category,r.game,r.participant) from (
     select n.category,g->>'title' as game,dense_rank() over(partition by n.category order by n.version) as participant
     from taa_editor.nominations n,jsonb_array_elements(n.entries) g
    ) r),'[]'));
 elsif action='review_delete' then
   delete from taa_editor.reviews where id=(p->>'id')::uuid and (author=who or taa_private.taa_is_host());
   if not found then raise insufficient_privilege; end if;
   return 'true'::jsonb;
 elsif action='review_save' then
   title:=trim(regexp_replace(p->>'game','[[:space:]]+',' ','g'));
   memo:=trim(p->>'body');
   if coalesce(length(title),0) not between 1 and 110 or coalesce(length(memo),0) not between 1 and 5000
     or jsonb_typeof(p->'score') is distinct from 'number' or length(p->>'signature')>60 then raise exception 'invalid'; end if;
   if p->>'id' is null then
     insert into taa_editor.reviews(author,game,body,score,signature,cover)
     values(who,title,memo,(p->>'score')::numeric,trim(coalesce(p->>'signature','')),p->>'cover');
   else
     update taa_editor.reviews set game=title,body=memo,score=(p->>'score')::numeric,
       signature=trim(coalesce(p->>'signature','')),cover=p->>'cover' where id=(p->>'id')::uuid and author=who;
     if not found then raise insufficient_privilege; end if;
   end if;
   return 'true'::jsonb;
 elsif action='totals' then
   if not taa_private.taa_is_host() then raise insufficient_privilege; end if;
   return coalesce((select jsonb_agg(t order by t.category,t.total desc,t.game) from (
     select n.category,min(g->>'title') game,count(*) total
     from taa_editor.nominations n, jsonb_array_elements(n.entries) g
     group by n.category,lower(g->>'title')) t),'[]');
 elsif action in ('add','edit','remove') then
   perform 1 from taa_editor.event where singleton and accepting for share;
   if not found then raise exception 'closed'; end if;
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
     if coalesce(length(title),0) not between 1 and 110 or length(memo)>5000 then raise exception 'invalid'; end if;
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
 return jsonb_build_object('accepting',(select accepting from taa_editor.event where singleton),'host',taa_private.taa_is_host(),'lists',
   (select coalesce(jsonb_object_agg(category,jsonb_build_object('entries',entries,'version',version)),'{}')
     from taa_editor.nominations where member=who));
end $$;
