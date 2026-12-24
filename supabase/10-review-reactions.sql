create table taa_editor.review_reactions(
 review uuid references taa_editor.reviews(id) on delete cascade,
 member uuid references auth.users(id) on delete cascade,
 choice smallint not null check(choice in (-1,1)),
 primary key(review,member)
);
create index reaction_member on taa_editor.review_reactions(member);
alter table taa_editor.review_reactions enable row level security;
revoke all on taa_editor.review_reactions from public,anon,authenticated;

create function taa_editor.reaction_counts(target uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('likes',count(*) filter(where choice=1),
   'dislikes',count(*) filter(where choice=-1),
   'reaction',coalesce(max(choice) filter(where member=(select taa_private.discord_member())),0))
 from taa_editor.review_reactions where review=target
$$;
revoke all on function taa_editor.reaction_counts(uuid) from public,anon,authenticated;

create or replace function taa_editor.review_page(skip_count int) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(t)||taa_editor.reaction_counts(t.id) order by t.added desc,t.id desc),'[]') from (
   select id,game,body,score,signature,cover,added,coalesce(author=taa_private.discord_member(),false) as mine
   from taa_editor.reviews order by added desc,id desc limit 9 offset greatest(0,skip_count)
 ) t
$$;

create function taa_editor.react(target uuid, value int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare who uuid:=taa_private.discord_member();
begin
 if who is null then raise insufficient_privilege; end if;
 if value=0 then
   delete from taa_editor.review_reactions where review=target and member=who;
 elsif value in (1,-1) then
   insert into taa_editor.review_reactions values(target,who,value)
   on conflict(review,member) do update set choice=excluded.choice;
 else raise exception 'invalid'; end if;
 return taa_editor.reaction_counts(target);
end $$;
create function public.taa_react_2027(target uuid,value int) returns jsonb
language sql security invoker set search_path='' as $$ select taa_editor.react(target,value) $$;
revoke all on function taa_editor.react(uuid,int),public.taa_react_2027(uuid,int) from public,anon;
grant execute on function taa_editor.react(uuid,int),public.taa_react_2027(uuid,int) to authenticated;
