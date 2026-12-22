-- Draft and live are independent snapshots. Only published covers leave the private schema.
create schema taa_editor;
revoke all on schema taa_editor from public,anon,authenticated;
grant usage on schema taa_editor to anon,authenticated;
create table taa_editor.event (
 singleton boolean primary key default true check(singleton),
 revision int not null default 0, draft jsonb not null default '{}',
 live jsonb not null default '{}', published int, opened boolean not null default false,
 challenge uuid, expires timestamptz
);
create table taa_editor.images(id uuid primary key, original text not null, cover text not null);
create table taa_editor.ballots(
 test boolean not null, member uuid references auth.users(id) on delete cascade,
 category int check(category between 0 and 15), game uuid not null,
 primary key(test,member,category)
);
revoke all on all tables in schema taa_editor from public,anon,authenticated;
alter table taa_editor.event enable row level security;
alter table taa_editor.images enable row level security;
alter table taa_editor.ballots enable row level security;
insert into taa_editor.event default values;
-- Import only active nominations from the former private preview.
do $$
declare r record; k uuid; g uuid;
begin
 for r in select s.*,d.title,d.studio,d.cover from public.taa_draft_slots s join public.taa_draft_games d on d.id=s.game
 where encode(sha256(convert_to(d.id,'UTF8')),'hex')<>'1a022bcca1e463734d1e64beefea7de7ac90e3ac8971b897c7ce21ac3b0c728b'
 loop
  k:=gen_random_uuid();g:=gen_random_uuid();
  insert into taa_editor.images values(k,r.cover,r.cover);
  update taa_editor.event set draft=jsonb_set(draft,array[r.category::text],jsonb_set(
    coalesce(draft->r.category::text,'[null,null,null,null,null]'),array[(r.position-1)::text],
    jsonb_build_object('id',g,'title',r.title,'studio',r.studio,'art',k)));
  insert into taa_editor.ballots select true,voter,r.category,g from public.taa_preview_votes where category=r.category and game=r.game;
 end loop;
end $$;

create function taa_editor.read_live(ids uuid[]) returns jsonb language sql stable security definer set search_path='' as $$
 select case when ids is null then jsonb_build_object('doc',e.live,'opened',e.opened,'published',e.published)
 else coalesce((select jsonb_object_agg(i.id,i.cover) from taa_editor.images i where i.id=any(ids)
 and i.id in (select (j->>'art')::uuid from jsonb_each(e.live) a, jsonb_array_elements(a.value) j)), '{}') end
 from taa_editor.event e
$$;
create function public.taa_public_2027(ids uuid[] default null) returns jsonb language sql stable security invoker set search_path='' as $$
 select taa_editor.read_live(ids)
$$;
revoke all on function taa_editor.read_live(uuid[]),public.taa_public_2027(uuid[]) from public;
grant execute on function taa_editor.read_live(uuid[]),public.taa_public_2027(uuid[]) to authenticated,anon;

create function taa_editor.manage(op text, p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
   if cat is null or cat not between 0 and 15 or jsonb_array_length(p->'items') is distinct from 5 then raise exception 'invalid'; end if;
   for item in select value from jsonb_array_elements(p->'items') loop
     if item='null' then items:=items||'[null]'::jsonb;continue;end if;
     title:=trim(item->>'title');studio:=trim(item->>'studio');
     if coalesce(length(title),0) not between 1 and 110 or coalesce(length(studio),0) not between 1 and 90 then raise exception 'invalid'; end if;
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
     items:=items||jsonb_build_array(jsonb_build_object('id',gid,'title',title,'studio',studio,'art',pic,
        'size',(item->>'size')::numeric,'dev',(item->>'dev')::numeric,'crop',item->'crop'));
   end loop;
   if exists(select 1 from taa_editor.ballots b where not b.test and b.category=cat and not exists(select 1 from jsonb_array_elements(items) j where j->>'id'=b.game::text)) then raise exception 'voted'; end if;
   update taa_editor.event set draft=jsonb_set(draft,array[cat::text],items),revision=revision+1,challenge=null returning * into e;
   delete from taa_editor.ballots b where b.test and b.category=cat and not exists(select 1 from jsonb_array_elements(items) j where j->>'id'=b.game::text);
   delete from taa_editor.images i where not exists(select 1 from jsonb_each(e.live) a,jsonb_array_elements(a.value) j where j->>'art'=i.id::text)
   and not exists(select 1 from jsonb_each(e.draft) a,jsonb_array_elements(a.value) j where j->>'art'=i.id::text);
 elsif op='arm' then
   if not exists(select 1 from jsonb_each(e.draft) a,jsonb_array_elements(a.value) j where j?'id') then raise exception 'empty'; end if;
   if exists(select 1 from taa_editor.ballots b where not b.test and not exists(
     select 1 from jsonb_array_elements(e.draft->b.category::text) j where j->>'id'=b.game::text)) then raise exception 'voted'; end if;
   token:=gen_random_uuid();
   update taa_editor.event set challenge=token, expires=now()+interval '3 minutes';
   return to_jsonb(token);
 elsif op='publish' then
   if e.challenge is null or e.expires<=now() or e.challenge is distinct from (p->>'token')::uuid or p->>'confirm' is distinct from 'PUBLICAR' then raise exception 'expired'; end if;
   if exists(select 1 from taa_editor.ballots b where not b.test and not exists(
     select 1 from jsonb_array_elements(e.draft->b.category::text) j where j->>'id'=b.game::text)) then raise exception 'voted'; end if;
   update taa_editor.event set live=draft,published=revision,opened=true,challenge=null returning * into e;
 elsif op='close' then
   update taa_editor.event set opened=false,challenge=null returning * into e;
 elsif op<>'draft' then raise exception 'invalid';
 end if;
 return jsonb_build_object('revision',e.revision,'published',e.published,'opened',e.opened,'doc',e.draft);
end $$;
create function public.taa_manage_2027(op text,p jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$
 select taa_editor.manage(op,p)
$$;
revoke all on function taa_editor.manage(text,jsonb),public.taa_manage_2027(text,jsonb) from public,anon;
grant execute on function taa_editor.manage(text,jsonb),public.taa_manage_2027(text,jsonb) to authenticated;
