-- Keep previews private. Public playback follows the published snapshot.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('taa-soundtracks-2027','taa-soundtracks-2027',false,12582912,array['audio/mpeg']);

create function taa_editor.live_track(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from taa_editor.event e, jsonb_array_elements(e.live->'3') g
               where e.singleton and g->>'track'=object_name)
$$;
revoke all on function taa_editor.live_track(text) from public;
grant execute on function taa_editor.live_track(text) to anon,authenticated;
create policy taa_track_upload on storage.objects for insert to authenticated
 with check(bucket_id='taa-soundtracks-2027' and name ~ '^[0-9a-f-]{36}[.]mp3$' and (select public.taa_is_host()));
create policy taa_track_preview on storage.objects for select to authenticated
 using(bucket_id='taa-soundtracks-2027' and (select public.taa_is_host()));
create policy taa_track_live on storage.objects for select to anon,authenticated
 using(bucket_id='taa-soundtracks-2027' and taa_editor.live_track(name));

-- Slot group 16 is the pair of presenters, never a ballot category. Scope all writes to the event row.
create or replace function taa_editor.manage(op text, p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e taa_editor.event; who uuid:=taa_private.discord_member(); testing boolean;
 cat int; gid uuid; item jsonb; items jsonb:='[]'; pic uuid; file jsonb; title text; studio text;
 token uuid; doc jsonb; result jsonb; old jsonb;
begin
 if who is null then raise insufficient_privilege; end if;
 testing:=coalesce((p->>'test')::boolean,false);
 if (testing or op not in ('votes','vote')) and not taa_private.taa_is_host() then raise insufficient_privilege; end if;
 if op in ('save','arm','publish','close') then
   select * into e from taa_editor.event for update;
   if (p->>'revision')::int is distinct from e.revision or (p->>'published')::int is distinct from e.published
      or (p->>'opened')::boolean is distinct from e.opened then raise exception 'stale'; end if;
 elsif op='vote' then
   select * into e from taa_editor.event for share;
 else select * into e from taa_editor.event;
 end if;
 if op in ('vote','votes') then
   doc:=case when testing then e.draft else e.live end;
   if op='vote' then
     if not testing and not e.opened then raise exception 'closed'; end if;
     if (p->>'version')::int is distinct from (case when testing then e.revision else e.published end) then raise exception 'stale'; end if;
     cat:=(p->>'category')::int;gid:=(p->>'game')::uuid;
     if cat is null or cat not between 0 and 15 or not (p?'game') then raise exception 'invalid'; end if;
     if gid is null then
       delete from taa_editor.ballots where test=testing and member=who and category=cat;
     else
       if not exists(select 1 from jsonb_array_elements(doc->cat::text) j where j->>'id'=gid::text) then raise exception 'invalid'; end if;
       insert into taa_editor.ballots values(testing,who,cat,gid)
       on conflict(test,member,category) do update set game=excluded.game;
     end if;
   end if;
   return coalesce((select jsonb_agg(jsonb_build_object('category',category,'game',game)) from taa_editor.ballots
     where test=testing and member=who),'[]');
 end if;
 if not taa_private.taa_is_host() then raise insufficient_privilege; end if;
 if op='original' then return (select to_jsonb(original) from taa_editor.images where id=(p->>'id')::uuid); end if;
 if op='covers' then return coalesce((select jsonb_object_agg(id,cover) from taa_editor.images where id in
   (select value::uuid from jsonb_array_elements_text(p->'ids'))),'{}'); end if;
 if op='results' then
   return jsonb_build_object('doc',e.live,'counts',(select coalesce(jsonb_object_agg(game,total),'{}') from
   (select game,count(*) total from taa_editor.ballots where not test group by game) t));
 end if;
 if op='save' then
   cat:=(p->>'category')::int;
   if cat is null or cat not between 0 and 16 or jsonb_array_length(p->'items') is distinct from (case when cat=16 then 2 else 5 end) then raise exception 'invalid'; end if;
   for item in select value from jsonb_array_elements(p->'items') loop
     if item='null' then items:=items||'[null]'::jsonb;continue;end if;
     title:=trim(item->>'title');studio:=coalesce(trim(item->>'studio'),'');
     if coalesce(length(title),0) not between 1 and 110 or length(studio)>90 or (cat<>16 and studio='') then raise exception 'invalid'; end if;
     gid:=(item->>'id')::uuid;
     select j into old from jsonb_array_elements(e.draft->cat::text) j where j->>'id'=gid::text;
     if gid is not null and old is null then raise exception 'invalid'; end if;
     gid:=coalesce(gid,gen_random_uuid());
     if exists(select 1 from jsonb_array_elements(items) j where j->>'id'=gid::text or lower(j->>'title')=lower(title)) then raise exception 'duplicate'; end if;
     file:=item->'file';
     if file is not null then
       if coalesce(file->>'cover','') not like 'data:image/webp;base64,%' or coalesce(file->>'original','') not like 'data:image/webp;base64,%'
        or length(file->>'cover')>1250000 or length(file->>'original')>4000000 then raise exception 'image'; end if;
       pic:=gen_random_uuid();
       insert into taa_editor.images values(pic,file->>'original',file->>'cover');
     else pic:=(old->>'art')::uuid;
     end if;
     if pic is null or coalesce((item->>'size')::numeric,7) not between 4 and 12
       or coalesce((item->>'dev')::numeric,6) not between 3 and 9 then raise exception 'invalid'; end if;
     if cat=3 and item->>'track' is not null and not exists(
       select from storage.objects o where o.bucket_id='taa-soundtracks-2027' and o.name=item->>'track'
     ) then raise exception 'invalid'; end if;
     items:=items||jsonb_build_array(jsonb_build_object('id',gid,'title',title,'studio',studio,'art',pic,
        'track',case when cat=3 then coalesce(item->'track',old->'track') end,
        'size',(item->>'size')::numeric,'dev',(item->>'dev')::numeric,'crop',item->'crop'));
   end loop;
   if exists(select 1 from taa_editor.ballots b where not b.test and b.category=cat and not exists(select 1 from jsonb_array_elements(items) j where j->>'id'=b.game::text)) then raise exception 'voted'; end if;
   update taa_editor.event set draft=jsonb_set(draft,array[cat::text],items),revision=revision+1,challenge=null where singleton returning * into e;
   delete from taa_editor.ballots b where b.test and b.category=cat and not exists(select 1 from jsonb_array_elements(items) j where j->>'id'=b.game::text);
   delete from taa_editor.images i where not exists(select 1 from jsonb_each(e.live) a,jsonb_array_elements(a.value) j where j->>'art'=i.id::text)
   and not exists(select 1 from jsonb_each(e.draft) a,jsonb_array_elements(a.value) j where j->>'art'=i.id::text);
 elsif op='arm' then
   if not exists(select 1 from jsonb_each(e.draft) a,jsonb_array_elements(a.value) j where a.key<>'16' and j?'id') then raise exception 'empty'; end if;
   if exists(select 1 from taa_editor.ballots b where not b.test and not exists(
     select 1 from jsonb_array_elements(e.draft->b.category::text) j where j->>'id'=b.game::text)) then raise exception 'voted'; end if;
   token:=gen_random_uuid();
   update taa_editor.event set challenge=token, expires=now()+interval '3 minutes' where singleton;
   return to_jsonb(token);
 elsif op='publish' then
   if e.challenge is null or e.expires<=now() or e.challenge is distinct from (p->>'token')::uuid or p->>'confirm' is distinct from 'PUBLICAR' then raise exception 'expired'; end if;
   if exists(select 1 from taa_editor.ballots b where not b.test and not exists(
     select 1 from jsonb_array_elements(e.draft->b.category::text) j where j->>'id'=b.game::text)) then raise exception 'voted'; end if;
   update taa_editor.event set live=draft,published=revision,opened=true,challenge=null where singleton returning * into e;
 elsif op='close' then
   update taa_editor.event set opened=false,challenge=null where singleton returning * into e;
 elsif op<>'draft' then raise exception 'invalid';
 end if;
 return jsonb_build_object('revision',e.revision,'published',e.published,'opened',e.opened,'doc',e.draft);
end $$;
