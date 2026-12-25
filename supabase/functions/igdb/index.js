// Only the game search string leaves the site. Credentials stay in Edge secrets.
const env=k=>Deno.env.get(k)
const client=env('IGDB_CLIENT_ID'),secret=env('IGDB_CLIENT_SECRET')
const headers={'Access-Control-Allow-Origin':'https://gameawards.github.io',
 'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
const json=(body,status=200)=>Response.json(body,{status,headers})
let auth,expires=0,refresh
async function token(){
 if(auth&&Date.now()<expires)return auth
 if(!refresh)refresh=(async()=>{
   const r=await fetch('https://id.twitch.tv/oauth2/token',{method:'POST',signal:AbortSignal.timeout(3500),
     body:new URLSearchParams({client_id:client,client_secret:secret,grant_type:'client_credentials'})})
   if(!r.ok)throw Error()
   const t=await r.json()
   expires=Date.now()+(t.expires_in-120)*1000
   return auth=t.access_token
 })().finally(()=>refresh=null)
 return refresh
}
const cache=new Map()
let next=0
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST')return json({},405)
 const authorization=req.headers.get('authorization')
 if(!authorization?.startsWith('Bearer '))return json({},401)
 try{
   const user=await fetch(env('SUPABASE_URL')+'/auth/v1/user',{headers:{authorization,apikey:env('SUPABASE_ANON_KEY')},signal:AbortSignal.timeout(3000)})
   if(!user.ok||(await user.json()).app_metadata?.provider!=='discord')return json({},401)
   if(!client||!secret)return json({demo:true})
   const {q}=await req.json()
   if(typeof q!=='string'||q.length>110)return json({},400)
   const term=q.replace(/[^\p{L}\p{N}\p{M} :&'.-]/gu,' ').replace(/\s+/g,' ').trim().toLowerCase()
   if(term.length<3)return json({games:[]})
   const hit=cache.get(term)
   if(hit?.until>Date.now())return json(hit.body)
   if(Date.now()<next)return json({},429)
   next=Date.now()+260
   const r=await fetch('https://api.igdb.com/v4/games',{method:'POST',signal:AbortSignal.timeout(4500),
     headers:{'Client-ID':client,Authorization:'Bearer '+await token(),Accept:'application/json','Content-Type':'text/plain'},
     body:'search "'+term+'"; fields name,first_release_date,cover.image_id,involved_companies.developer,involved_companies.company.name; limit 5;'})
   if(r.status===401)auth=null
   if(!r.ok)throw Error()
   const games=(await r.json()).filter(g=>g.name&&g.name.length<=110).map(g=>({
     id:'igdb:'+g.id,title:g.name,year:g.first_release_date?new Date(g.first_release_date*1000).getUTCFullYear():null,
     image:g.cover?.image_id||'',dev:(g.involved_companies||[]).filter(c=>c.developer).map(c=>c.company?.name).filter(Boolean).join(', ').slice(0,150)
   }))
   if(cache.size>=250)cache.delete(cache.keys().next().value)
   cache.set(term,{body:{games},until:Date.now()+600000})
   return json({games})
 }catch{return json({},503)}
})
