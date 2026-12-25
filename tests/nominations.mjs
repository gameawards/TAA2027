// Integration test in an ephemeral database. Requires @electric-sql/pglite. Run from the repository root.
import {PGlite} from '@electric-sql/pglite'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite(),host='11111111-1111-1111-1111-111111111111',user='22222222-2222-2222-2222-222222222222'
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated;grant select,insert on storage.objects to anon,authenticated;
insert into auth.users values('${host}'),('${user}');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.member')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$select '{"app_metadata":{"provider":"discord"},"amr":[{"method":"oauth"}]}'::jsonb$$;`)
for(let f of readdirSync('supabase').filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync('supabase/'+f,'utf8'))
const call=async(a,p={})=>(await db.query('select public.taa_nominations_2027($1,$2) as v',[a,JSON.stringify(p)])).rows[0].v
await db.exec(`insert into taa_private.host(account) values ('${host}');set role anon`)
await assert.rejects(call('mine'))
await db.exec(`set role authenticated;set test.member='${user}'`)
await assert.rejects(call('totals'));await assert.rejects(call('add',{category:16,title:'X'}))
let args={category:0,title:'Game',memo:'Private'}
let d=await call('add',args);await assert.rejects(call('add',args),/stale/)
args.version=d.lists[0].version
await assert.rejects(call('add',{...args,title:' gamE '}),/duplicate/)
for(let i=1;i<5;i++){d=await call('add',{...args,title:'Game '+i});args.version=d.lists[0].version}
await assert.rejects(call('add',{...args,title:'Six'}),/full/)
let date=d.lists[0].entries[0].added
d=await call('edit',{...args,title:'Edited',slot:0});assert.equal(d.lists[0].entries[0].added,date)
d=await call('remove',{...args,version:d.lists[0].version,slot:1})
assert.equal(d.lists[0].entries.length,4)
await db.exec(`set test.member='${host}'`)
assert.deepEqual((await call('mine')).lists,{})
await call('add',{category:0,title:'edited'})
let report=await call('totals');assert.equal(report[0].total,2);assert(!JSON.stringify(report).includes('Private'))
await db.exec(`set test.member='${user}'`);assert.deepEqual(await call('mine'),d)
console.log('DB PASS')
await assert.rejects(call('report'))
await assert.rejects(call('collection',{accepting:false}))
const page=async()=>(await db.query('select public.taa_reviews_2027() v')).rows[0].v
const rev={game:'Sea of Sorrow',body:'R'.repeat(5000),score:9.5}
await call('review_save',rev)
const {id}= (await page())[0]
const react=async v=>(await db.query('select public.taa_react_2027($1,$2) v',[id,v])).rows[0].v
await assert.rejects(react(2))
assert.deepEqual(await react(1),{likes:1,dislikes:0,reaction:1})
assert.equal((await react(1)).likes,1)
assert.deepEqual(await react(-1),{likes:0,dislikes:1,reaction:-1})
assert.equal((await react(0)).dislikes,0)
await react(1)
await assert.rejects(call('review_save',{...rev,score:11}))
await assert.rejects(call('review_save',{...rev,body:'R'.repeat(5001)}))
await call('review_save',{...rev,id,body:'Updated'})
await call('add',{category:3,title:'Sea of Sorrow',memo:'Z'.repeat(5000)})
let more=await call('mine')
await call('add',{category:3,title:'Silksong Sea of Sorrow',version:more.lists[3].version})
await db.exec("set role anon;set test.member='00000000-0000-0000-0000-000000000000'")
await assert.rejects(react(1))
const pub=(await page())[0]
assert.equal(pub.likes,1);assert.equal(pub.reaction,0)
assert.equal(pub.body,'Updated');assert.equal(pub.signature,'');assert(!pub.mine&&!pub.author)
await db.exec(`set role authenticated;set test.member='${host}'`)
await assert.rejects(call('review_save',{...rev,id}))
assert.deepEqual(await react(-1),{likes:1,dislikes:1,reaction:-1})
const data=await call('collection',{accepting:false})
const same=data.rows.filter(x=>x.category===3)
assert.equal(same.length,2);assert.equal(same[0].participant,same[1].participant)
assert(!JSON.stringify(data).includes('Private')&&!JSON.stringify(data).includes(user))
await assert.rejects(call('add',{category:1,title:'Closed'}),/closed/)
await call('collection',{accepting:true});await call('review_delete',{id})
assert.deepEqual(await page(),[])
console.log('REVIEWS PASS')
const catalog={id:'igdb:123',year:2025,image:'co123',dev:'Studio'}
const saved=await call('add',{category:7,title:'Title',catalog})
assert.equal(saved.lists[7].entries[0].catalog.id,catalog.id)
await assert.rejects(call('add',{category:7,title:'Alias',catalog,version:saved.lists[7].version}),/duplicate/)
assert((await call('report')).rows.some(r=>r.catalog_id===catalog.id))
await assert.rejects(call('add',{category:8,title:'Invalid',catalog:{...catalog,image:'https://example.org'}}),/invalid/)
console.log('CATALOG PASS')
const track=host+'.mp3',upload="insert into storage.objects values ('taa-soundtracks-2027','"+track+"')"
const visible=async()=> (await db.query("select name from storage.objects")).rows.length
const manage=async(op,p={})=>(await db.query('select public.taa_manage_2027($1,$2) as v',[op,JSON.stringify(p)])).rows[0].v
await db.exec("set role authenticated;set test.member='"+user+"'")
await assert.rejects(db.exec(upload),/row-level security/)
await db.exec("set test.member='"+host+"';"+upload)
const file={cover:'data:image/webp;base64,AA==',original:'data:image/webp;base64,AA=='}
const draft=await manage('save',{...await manage('draft'),category:3,items:[{title:'Game',studio:'Studio',file,track},null,null,null,null]})
assert.equal(draft.doc[3][0].track,track)
assert.equal(await visible(),1)
await db.exec("set test.member='"+user+"'")
assert.equal(await visible(),0)
await db.exec("set role anon")
assert.equal(await visible(),0)
await db.exec("set role authenticated;set test.member='"+host+"'")
await manage('publish',{...draft,token:await manage('arm',draft),confirm:'PUBLICAR'})
await db.exec('set role anon')
assert.equal(await visible(),1)
console.log('SOUNDTRACK PASS')
await db.exec("set role authenticated;set test.member='"+host+"'")
const gif='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
const crop={x:.5,y:.5,z:1,w:1,h:.89}
const animated=await manage('save',{...await manage('draft'),category:0,items:[{title:'Game',studio:'Studio',file:{cover:gif},crop},null,null,null,null]})
const art=animated.doc[0][0].art
assert.deepEqual(animated.doc[0][0].crop,crop)
assert.equal(await manage('original',{id:art}),gif)
assert.equal((await manage('covers',{ids:[art]}))[art],gif)
console.log('GIF PASS')
