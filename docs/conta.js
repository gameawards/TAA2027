const conta=(()=>{
 const {url,publishableKey}=window.taaConfig;
 let configured=false;
 const ready=(async()=>{
   if(!url||!publishableKey)return false;
   try{
     const response=await fetch(url+'/auth/v1/settings',{headers:{apikey:publishableKey},signal:AbortSignal.timeout(6000),cache:'no-store'});
     configured=response.ok&&(await response.json()).external?.discord===true;
   }catch{}
   return configured;
 })();
 const requested=new URLSearchParams(location.search).get('modo');
 const mode=requested==='teste'?'previa':requested;
 const base=new URL('./',location.href);
 const oldSite='https://the-axuleia-awards-2027.glovedwillow17.chatgpt.site';
 const client=ready.then(enabled=>enabled?import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm').then(async({createClient})=>{
   const db=createClient(url,publishableKey,{auth:{flowType:'pkce',storageKey:'taa2027-session',detectSessionInUrl:false}});
   const code=new URLSearchParams(location.search).get('code');
   if(code){
     const {error}=await db.auth.exchangeCodeForSession(code);
     if(error)throw error;
     const back=sessionStorage.getItem('taa2027-back')||'';
     sessionStorage.removeItem('taa2027-back');
     const target=new URL(back,base);
     location.replace(target.origin===base.origin&&target.pathname===base.pathname?target.href:base.href);
     return new Promise(()=>{});
   }
   if(mode==='previa')db.auth.onAuthStateChange(event=>{
     if(event==='SIGNED_OUT')location.replace(base.href);
   });
   return db;
 }):null);
 async function login(){
   if(!await ready){location.assign(oldSite+(mode==='apuracao'?'/apuracao':'/teste'));return}
   sessionStorage.setItem('taa2027-back',location.href);
   const db=await client;
   const {error}=await db.auth.signInWithOAuth({provider:'discord',options:{redirectTo:base.href}});
   if(error)throw error;
 }
 async function logout(){
   const db=await client;
   if(db){const {error}=await db.auth.signOut({scope:'local'});if(error)throw error}
   location.replace(base.href);
 }
 async function run(query){
   const {data,error}=await query;
   if(error)throw Error(error.code==='42501'?'403':'request');
   return data;
 }
 async function request(action,value){
   const db=await client;
   if(!db)throw Error('401');
   const {data:{session}}=await db.auth.getSession();
   if(!session||session.user.app_metadata?.provider!=='discord')throw Error('401');
   const id=session.user.id;
   if(action==='perfil'){
     if(value!==undefined)await run(db.from('taa_profiles').upsert({member:id,avatar:value}));
     const [row,host]=await Promise.all([run(db.from('taa_profiles').select('avatar').eq('member',id).maybeSingle()),run(db.rpc('taa_is_host'))]);
     return {avatar:row?.avatar??null,host};
   }
   if(action==='previa'){
     if(!await run(db.rpc('taa_is_host')))throw Error('403');
     const votes=()=>run(db.from('taa_preview_votes').select('category,game').eq('voter',id));
     if(value){
       const {category,game}=value;
       const table=db.from('taa_preview_votes');
       if(game===null)await run(table.delete().eq('voter',id).eq('category',category));
       else await run(table.upsert({voter:id,category,game}));
       return votes();
     }
     const [games,slots,ballots]=await Promise.all([
       run(db.from('taa_draft_games').select('id,title,studio,cover')),
       run(db.from('taa_draft_slots').select('category,position,game')),votes()
     ]);
     return {games,slots,votes:ballots};
   }
   if(action==='apuracao')return {totals:await run(db.rpc('taa_trial_results'))};
   throw Error('invalid');
 }
 return {get configured(){return configured},mode,login,logout,request};
})();
