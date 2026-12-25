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
   db.auth.onAuthStateChange(event=>{
     if(event==='SIGNED_OUT'&&(mode==='previa'||location.hash==='#indicacoes'))location.replace(base.href);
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
   if(action==='reviews'){
     if(db)return run(db.rpc('taa_reviews_2027',{skip_count:value}));
     const res=await fetch(url+'/rest/v1/rpc/taa_reviews_2027',{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({skip_count:value})});
     if(!res.ok)throw Error('request');
     return res.json();
   }
   if(!db)throw Error('401');
   const {data:{session}}=await db.auth.getSession();
   if(!session||session.user.app_metadata?.provider!=='discord')throw Error('401');
   const id=session.user.id;
   if(action==='perfil'){
     if(value!==undefined)await run(db.from('taa_profiles').upsert({member:id,avatar:value}));
     const [row,host]=await Promise.all([run(db.from('taa_profiles').select('avatar').eq('member',id).maybeSingle()),run(db.rpc('taa_is_host'))]);
     return {avatar:row?.avatar??null,host};
   }
   if(action==='catalog'){
     const res=await fetch(url+'/functions/v1/igdb',{method:'POST',headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({q:value}),signal:AbortSignal.timeout(8500)});
     if(!res.ok)throw Error('catalog');
     return res.json();
   }
   if(action==='react')return run(db.rpc('taa_react_2027',value));
   if(action==='nominations'){
     const {data,error}=await db.rpc('taa_nominations_2027',value);
     if(error)throw Error(error.code==='42501'?'403':error.message);
     return data;
   }
   if(action==='stream'){
     const {error}=await db.rpc('taa_stream_2027',value);
     if(error)throw Error(error.code==='42501'?'403':error.message);
     return;
   }
   if(action==='editor'){
     const {data,error}=await db.rpc('taa_manage_2027',{op:value.op,p:value.payload||{}});
     if(error)throw Error(error.code==='42501'?'403':error.message);
     return data;
   }
   if(action==='apuracao')return {totals:await run(db.rpc('taa_trial_results'))};
   throw Error('invalid');
 }
 async function soundtrack(name,file){
   const db=await client;
   if(!db)throw Error('request');
   const bucket=db.storage.from('taa-soundtracks-2027');
   if(file)return run(bucket.upload(name,file,{contentType:'audio/mpeg'}));
   return (await run(bucket.createSignedUrl(name,3600))).signedUrl;
 }
 return {soundtrack,get configured(){return configured},mode,login,logout,request};
})();
