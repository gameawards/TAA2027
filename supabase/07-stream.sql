-- The live broadcast can change independently of voting and nomination drafts.
alter table taa_editor.event add column stream_url text not null default '';

create function taa_editor.set_stream(new_url text, previous_url text)
returns text language plpgsql security definer set search_path='' as $$
begin
 if not taa_private.taa_is_host() then raise insufficient_privilege; end if;
 if new_url is null or length(new_url)>2048 or
    (new_url<>'' and new_url !~ '^https://[a-z0-9.-]+[.][a-z0-9-]+(:[0-9]+)?(/[^[:space:][:cntrl:]]*)?$')
 then raise exception 'invalid_link'; end if;
 update taa_editor.event set stream_url=new_url where singleton and stream_url=previous_url;
 if not found then raise exception 'stale_link'; end if;
 return new_url;
end $$;
create function public.taa_stream_2027(new_url text, previous_url text)
returns text language sql security invoker set search_path='' as $$
 select taa_editor.set_stream(new_url,previous_url)
$$;
revoke all on function taa_editor.set_stream(text,text),public.taa_stream_2027(text,text) from public,anon;
grant execute on function taa_editor.set_stream(text,text),public.taa_stream_2027(text,text) to authenticated;
create or replace function taa_editor.read_live(ids uuid[]) returns jsonb language sql stable security definer set search_path='' as $$
 select case when ids is null then jsonb_build_object('stream',e.stream_url,'doc',e.live,'opened',e.opened,'published',e.published)
 else coalesce((select jsonb_object_agg(i.id,i.cover) from taa_editor.images i where i.id=any(ids)
 and i.id in (select (j->>'art')::uuid from jsonb_each(e.live) a, jsonb_array_elements(a.value) j)), '{}') end
 from taa_editor.event e
$$;
