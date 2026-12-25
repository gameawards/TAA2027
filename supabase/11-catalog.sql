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
     select n.category,g->>'title' as game,g#>>'{catalog,id}' as catalog_id,dense_rank() over(partition by n.category order by n.version) as participant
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
     if p->'catalog' is not null and p->'catalog'<>'null'::jsonb and (
       coalesce(p#>>'{catalog,id}','') !~ '^(igdb:[1-9][0-9]{0,9}|demo:[a-z0-9-]{1,40})$'
       or coalesce(p#>>'{catalog,image}','') !~ '^[a-zA-Z0-9_]{0,40}$'
       or coalesce(p#>>'{catalog,year}','') !~ '^([0-9]{4})?$'
       or length(p#>>'{catalog,dev}')>150) then raise exception 'invalid'; end if;
     if exists(select 1 from jsonb_array_elements(games) with ordinality a(g,k)
       where k<>slot+1 and (lower(g->>'title')=lower(title) or g#>>'{catalog,id}'=p#>>'{catalog,id}')) then raise exception 'duplicate'; end if;
     item:=jsonb_build_object('title',title,'memo',memo,'added',moment);
     if p#>>'{catalog,id}' is not null then
       item:=item||jsonb_build_object('catalog',jsonb_build_object('id',p#>>'{catalog,id}',
         'image',p#>>'{catalog,image}','year',p#>>'{catalog,year}','dev',p#>>'{catalog,dev}'));
     elsif action='edit' and not (p?'catalog') and games->slot->>'title'=title and games->slot?'catalog' then
       item:=item||jsonb_build_object('catalog',games->slot->'catalog');
     end if;
     games:=jsonb_set(games,array[slot::text],item,true);
   end if;
   update taa_editor.nominations set entries=games,version=gen_random_uuid() where member=who and category=cat;
 elsif action is distinct from 'mine' then raise exception 'invalid';
 end if;
 return jsonb_build_object('accepting',(select accepting from taa_editor.event where singleton),'host',taa_private.taa_is_host(),'lists',
   (select coalesce(jsonb_object_agg(category,jsonb_build_object('entries',entries,'version',version)),'{}')
     from taa_editor.nominations where member=who));
end $$;
