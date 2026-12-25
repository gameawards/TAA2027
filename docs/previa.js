(async()=>{
 const list=stage.querySelector('.candidate-list');
 const reveal=()=>list.removeAttribute('aria-busy');
 if(conta.mode==='apuracao')return reveal();
 const test=conta.mode==='previa';
 const manage=(op,payload={})=>conta.request('editor',{op,payload});
 async function live(ids=null){
   const {url,publishableKey}=window.taaConfig;
   const r=await fetch(url+'/rest/v1/rpc/taa_public_2027',{method:'POST',cache:'no-store',
    headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({ids}),signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('request');
   return r.json();
 }
 const watch=document.querySelector('#home-main [popovertarget="live-info"]');
 function setStream(url){
   if(!watch)return;
   if(!url||!url.startsWith('https://')){
     watch.onclick=null;watch.setAttribute('popovertarget','live-info');
     watch.removeAttribute('aria-label');return;
   }
   watch.removeAttribute('popovertarget');
   watch.setAttribute('aria-label','Assistir à transmissão em outra aba');
   watch.onclick=()=>window.open(url,'_blank','noopener,noreferrer');
 }
 async function readStream(){
   const url=(await live()).stream||'';
   setStream(url);return url;
 }
 function applyCrop(img,crop){
   const {x,y,w,h}=crop||{};
   if(!(w>0&&h>0&&Number.isFinite(x)&&Number.isFinite(y))){
     img.style.removeProperty('object-fit');
     img.style.removeProperty('transform');
     return;
   }
   img.style.objectFit='fill';
   img.style.transform='scale('+(1/w)+','+(1/h)+') translate('+((.5-x)*100)+'%,'+((.5-y)*100)+'%)';
 }
 const covers=new Map();
 async function images(items){
   const ids=[...new Set(items.filter(Boolean).map(g=>g.art).filter(id=>id&&!covers.has(id)))];
   if(ids.length){
     const files=await (test?manage('covers',{ids}):live(ids));
     for(const [id,src] of Object.entries(files))covers.set(id,src);
     if(ids.some(id=>!covers.has(id)))throw Error('image');
   }
   return covers;
 }
 const node=(tag,txt,cls)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;if(cls)el.className=cls;return el};
 const status=node('div','','preview-status');
 status.role='status';document.body.append(status);
 let timeout;
 function notify(message){
   status.textContent=message;clearTimeout(timeout);
   timeout=setTimeout(()=>status.textContent='',4800);
 }
 const count=document.querySelector('.vote-count');
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
 let data, votes=[], guest=false, generation=0;
 try{data=await (test?manage('draft'):live())}
 catch(err){
   if(test)status.textContent=['401','403'].includes(err.message)?'Entre com a conta mestra para acessar a prévia.':'Falha ao carregar a prévia. Recarregue a página.';
   else count.textContent='Não foi possível consultar a votação. Atualize a página.';
   return reveal();
 }
 if(test)readStream().catch(()=>{});
 if(!test){
   setStream(data.stream);
   let checking=false;
   async function refresh(){
     if(document.hidden||checking)return;
     checking=true;
     try{
       const state=await live();
       setStream(state.stream);
       if(state.published!==data.published||state.opened!==data.opened)location.reload();
     }catch{}finally{checking=false}
   }
   document.addEventListener('visibilitychange',refresh);
   setInterval(refresh,60000);
   if(data.published==null)return reveal();
   const home=document.querySelector('.explore-card[popovertarget="aviso-votar"]');
   home.removeAttribute('popovertarget');
   home.querySelector('.explore-kicker').textContent=data.opened?'Votação aberta':'Votação encerrada';
   home.querySelector('.nav-label').textContent=data.opened?'Vote':'Ver nomeados';
   home.onclick=()=>{location.hash='categorias'};
 }
 async function readVotes(){
   try{votes=await manage('votes',{test});guest=false}
   catch(err){if(!test&&err.message==='401')guest=true;else throw err}
 }
 try{await readVotes()}catch{status.textContent='Não foi possível consultar seus votos. Recarregue a página.';return reveal()}
 const frames=[...document.querySelectorAll('#hosts .host-frame')].map(svg=>{
   const frame=node('figure',null,'host-frame');
   svg.replaceWith(frame);svg.classList.remove('host-frame');
   const photo=svg.querySelector('image'),placeholder=svg.querySelector('.host-placeholder'),name=node('figcaption');
   name.hidden=true;
   frame.append(svg,name);
   return {frame,photo,placeholder,name};
 });
 let hostDraw=0;
 async function showHosts(){
   const stamp=++hostDraw,hosts=data.doc[16]||[];
   frames.forEach(({photo,placeholder,name,frame},i)=>{
     const host=hosts[i];
     photo.setAttribute('display','none');
     placeholder.removeAttribute('display');
     name.hidden=!host;name.textContent=host?.title||'';
     if(host?.studio)name.append(node('span',host.studio));
     frame.style.setProperty('--host-role',(host?.dev||6.2)+'cqw');
     frame.style.setProperty('--host-name',(host?.size||8.2)+'cqw');
   });
   try{
     const files=await images(hosts);
     if(stamp!==hostDraw)return;
     frames.forEach(({photo,placeholder},i)=>{
       if(!hosts[i])return;
       photo.setAttribute('href',files.get(hosts[i].art));
       photo.removeAttribute('display');
       placeholder.setAttribute('display','none');
     });
   }catch{notify('Não foi possível carregar as fotos dos hosts.')}
 }
 showHosts();
 const byAward=awards2027.map(()=>new Map());
 function assign(){
   byAward.forEach((m,i)=>{
     m.clear();
     (data.doc[i]||[]).forEach((g,j)=>{if(g)m.set(j+1,g)});
   });
 }
 assign();
 [...directory.children].forEach(link=>link.append(node('small','','draft-total')));
 // Use the same size for every title and reserve space for the studio.
 function fitTitles(){
   const titles=[...list.querySelectorAll('.nominee-cover:not(.pending) + .nominee-credit strong:not([data-manual])')];
   const width=titles[0]?.closest('li').clientWidth;
   if(!width)return;
   let low=50,high=98;
   titles.forEach(el=>el.style.overflowWrap='normal');
   while(low<high){
     const mid=Math.ceil((low+high)/2);
     list.style.setProperty('--game-size',mid/10+'cqw');
     const fits=titles.every(el=>el.offsetHeight<=width*.224+0.5 && el.scrollWidth<=el.clientWidth);
     if(fits)low=mid;
     else high=mid-1;
   }
   list.style.setProperty('--game-size',low/10+'cqw');
   titles.forEach(el=>el.style.removeProperty('overflow-wrap'));
 }
 let previousWidth=0;
 new ResizeObserver(([entry])=>{
   const width=entry.contentRect.width;
   if(previousWidth!==width){previousWidth=width;fitTitles()}
 }).observe(list);
 document.fonts.ready.then(fitTitles);
 const cards=[...document.querySelectorAll('.candidate-list li')];
 const dialog=node('dialog','','confirm-trial');
 const info=node('div','','vote-info');
 const question=node('p','','vote-question');
 const heading=node('h2');
 const preview=node('div','','vote-preview');
 const actions=node('div','','nominee-actions');
 const cancel=node('button','','watch-button secondary-action'),confirm=node('button','','watch-button');
 confirm.append(node('span','Confirmar','nav-label'));
 cancel.append(node('span','Cancelar','nav-label'));
 cancel.autofocus=true;
 actions.append(confirm,cancel);
 info.append(question,heading);
 question.id='vote-action';heading.id='vote-award';preview.id='vote-game';
 dialog.setAttribute('aria-labelledby','vote-action vote-award vote-game');
 dialog.append(info,preview,actions);
 decoratePanel(dialog,()=>dialog.close());
 // Extra stars only on the ballot dialog's own copy of the sky.
 const voteSky=dialog.querySelector('.vote-stars');
 let starSeed=2027;
 const nextStar=()=>((starSeed=Math.imul(starSeed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<90;i++){
   const star=document.createElement('i');
   star.style.left=nextStar()*100+'%';
   star.style.top=nextStar()*100+'%';
   star.style.opacity=.17+nextStar()*.31;
   voteSky.append(star);
 }
 document.body.append(dialog);
 let pending=null,busy=false;
 cancel.onclick=()=>dialog.close();

 // Only the soundtrack category has audio. Resolve private URLs on demand.
 const volume=document.createElement('div');
 volume.className='track-volume';
 volume.innerHTML=`<button type="button">
   <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
     <path d="M3 10h5l6-5v18l-6-5H3z"/>
     <path class="wave" d="M18 10a6 6 0 0 1 0 8"/>
     <path class="wave far" d="M21 6.5a10 10 0 0 1 0 15"/>
     <path class="silent" d="m18 11 6 6m0-6-6 6"/>
   </svg></button>
   <input aria-label="Volume da trilha sonora" type="range" min="0" max="100" value="40">`;
 const [toggle,slider]=volume.children;
 const tracks=new Map();
 let blocked=null;
 function retrySound(e){
   if(!blocked||!e.isTrusted||volume.contains(e.target)||document.hidden)return;
   const retry=blocked;
   blocked=null;
   retry();
 }
 for(const event of ['click','keydown','touchend','pointerdown']){
   document.addEventListener(event,retrySound,{capture:true,passive:true});
 }
 let target=null,player=null,serial=0,previous=40;
 try{
   const saved=localStorage.getItem('taa-track-volume');
   // The old control automatically stored 18 even without user interaction.
   if(saved!==null&&saved!=='18')slider.value=saved;
   const current=localStorage.getItem('taa-volume-v2');
   if(current!==null)slider.value=current;
 }catch{}
 function adjust(){
   const v=Number(slider.value);
   if(player&&v)fade(player,v/100,60);
   if(v)previous=v;
   volume.dataset.level=!v?'mute':v<35?'low':'on';
   slider.style.setProperty('--filled',v+'%');
   slider.setAttribute('aria-valuetext',v+'%');
   toggle.title=v?'Silenciar':'Ativar som';
   toggle.setAttribute('aria-label',toggle.title);
   try{localStorage.setItem('taa-volume-v2',slider.value)}catch{}
   if(!v)silence();
 }
 const fades=new Map();
 function fade(audio,to,duration){
   cancelAnimationFrame(fades.get(audio));
   const from=audio.volume,start=performance.now();
   function step(now){
     const t=Math.max(0,Math.min(1,(now-start)/duration));
     audio.volume=from+(to-from)*t*t*(3-2*t);
     if(t<1){fades.set(audio,requestAnimationFrame(step));return}
     fades.delete(audio);
     if(!to)audio.pause();
   }
   step(start);
 }
 function stopTrack(){
   serial++;target=null;blocked=null;
   if(player)fade(player,0,160);
   player=null;
 }
 function silence(){
   serial++;target=null;blocked=null;player=null;
   for(const frame of fades.values())cancelAnimationFrame(frame);
   fades.clear();
   for(const {audio} of tracks.values()){audio.volume=0;audio.pause()}
 }
 adjust();
 slider.oninput=adjust;
 toggle.onclick=e=>{
   if(e.pointerType==='touch'&&matchMedia('(max-width:1100px)').matches&&!volume.classList.contains('touch-open')){
     volume.classList.add('touch-open');slider.focus({preventScroll:true});return;
   }
   slider.value=+slider.value?0:previous;adjust();
 };
 document.addEventListener('pointerdown',e=>{if(!volume.contains(e.target))volume.classList.remove('touch-open')});
 async function listen(card,i){
   if(card===target)return;
   stopTrack();
   const name=byAward[3].get(i+1)?.track;
   if(!name||lastAward!==3||!Number(slider.value)||document.hidden||stage.closest('[hidden]'))return;
   target=card;
   const token=serial;
   try{
     let entry=tracks.get(name);
     if(!entry||entry.expires<=Date.now()){
       const url=await conta.soundtrack(name);
       if(token!==serial)return;
       const audio=new Audio(url);
       audio.loop=true;
       audio.volume=0;
       if(entry&&!entry.audio.ended)audio.currentTime=entry.audio.currentTime;
       entry={audio,expires:Date.now()+3300000};
       tracks.set(name,entry);
     }
     player=entry.audio;
     const audio=player;
     if(audio.paused)audio.volume=0;
     cancelAnimationFrame(fades.get(audio));
     await audio.play();
     if(token===serial)fade(audio,Number(slider.value)/100,120);
   }catch(e){
     if(token!==serial)return;
     if(e.name==='NotAllowedError'){
       // Keep the loaded element, so the gesture can call play() synchronously.
       blocked=()=>{target=null;player=null;listen(card,i)};
       return;
     }
     stopTrack();tracks.delete(name);
     notify('Não foi possível tocar esta faixa.');
   }
 }
 cards.forEach((card,i)=>{
   card.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')listen(card,i)});
   card.addEventListener('pointerleave',()=>{if(!dialog.open&&target===card)stopTrack()});
   card.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))listen(card,i)});
   card.addEventListener('focusout',()=>{if(!dialog.open&&target===card)stopTrack()});

 });
 dialog.addEventListener('close',()=>{
   if(!dialog.open&&target&&!target.matches(':hover')&&!target.querySelector(':focus-visible'))stopTrack();
 });
 window.addEventListener('pagehide',silence);
 window.addEventListener('blur',silence);
 document.addEventListener('visibilitychange',silence);

 function draw(){
   stopTrack();
   const stamp=++generation;
   const valid=votes.filter(v=>[...byAward[v.category].values()].some(g=>g.id===v.game));
   const total=byAward.filter(m=>m.size).length;
   count.textContent=(test?'Votos de teste':data.opened?'Votos dados':'Votação encerrada')+' · '+valid.length+'/'+total;
   if(lastAward===3&&[...byAward[3].values()].some(g=>g.track))document.querySelector('.profile-tools').prepend(volume);
   else volume.remove();
   [...directory.children].forEach((tile,i)=>{
     const voted=valid.some(v=>v.category===i);
     tile.classList.toggle('voted',voted);
     const badge=tile.querySelector('small');
     badge.className=voted?'voted-badge':'draft-total';
     badge.textContent=voted?'Votado':test?byAward[i].size+'/5':byAward[i].size?'':'Em breve';
   });
   if(lastAward<0)return;
   const current=byAward[lastAward];
   const choice=valid.find(v=>v.category===lastAward)?.game;
   cards.forEach((card,i)=>{
     const game=current.get(i+1);
     const selected=!!game&&game.id===choice;
     const cover=card.querySelector('.nominee-cover');
     cover.classList.toggle('pending',!game);
     // Never expose a placeholder or the previous game's bitmap while a cover loads.
     const art=game?.art||'';
     if((cover.dataset.art||'')!==art){
       cover.dataset.art=art;
       const img=document.createElement('img');
       img.alt='';
       if(!game)img.src='./interrogacao.webp';
       else if(covers.has(art))img.src=covers.get(art);
       applyCrop(img,game?.crop);
       cover.replaceChildren(img);
     }
     const title=card.querySelector('strong'),studio=card.querySelector('.nominee-credit span');
     title.textContent=game?.title||'A ser';studio.textContent=game?.studio||'anunciado';
     title.toggleAttribute('data-manual',!!game?.size);
     title.style.fontSize=game?.size?game.size+'cqw':'';
     studio.style.fontSize=game?.dev?game.dev+'cqw':'';
     card.classList.toggle('picked',selected);
     card.classList.toggle('unchosen',!!choice&&!selected);
     const btn=card.querySelector('button');
     btn.hidden=!game||(!test&&!data.opened);
     btn.disabled=busy||!game;
     btn.setAttribute('aria-pressed',String(selected));
     const action=guest?'Entrar para votar':selected?'Retirar voto':choice?'Trocar voto':'Votar';
     btn.setAttribute('aria-label',action+' · '+(game?.title||''));
     btn.textContent=action;
   });
   reveal();
   images([...current.values()]).then(cache=>{
     if(stamp===generation)current.forEach((g,pos)=>{
       const img=cards[pos-1].querySelector('.nominee-cover img');
       if(!img.hasAttribute('src'))img.src=cache.get(g.art);
     });
   }).catch(()=>notify('Falha ao carregar as capas. Atualize para tentar novamente.'));
   fitTitles();
 }
 cards.forEach((card,i)=>{
   const btn=node('button','','ballot-button');
   card.append(btn);
   btn.onclick=()=>{
     const game=byAward[lastAward]?.get(i+1);
     if(!game||busy||(!test&&!data.opened))return;
     if(guest){document.querySelector('#account').click();return}
     const remove=card.classList.contains('picked');
     pending={category:lastAward,game:remove?null:game.id,test,version:test?data.revision:data.published};
     question.textContent=remove?'Retirar voto?':card.classList.contains('unchosen')?'Trocar voto?':'Confirmar voto?';
     heading.replaceChildren(directory.children[lastAward].querySelector('div').cloneNode(true));
     heading.classList.toggle('long-category',Array.from(heading.firstChild.children).some(line=>line.textContent.length>9));
     preview.replaceChildren(card.querySelector('.asset-surface').cloneNode(true));
     if(!game.size)preview.querySelector('strong').style.fontSize=list.style.getPropertyValue('--game-size');
     listen(card,i);
     dialog.showModal();
   };
 });
 confirm.onclick=async()=>{
   if(!pending||busy)return;
   const vote=pending;
   pending=null;busy=true;dialog.close();draw();
   try{
     votes=await manage('vote',vote);
     notify(vote.game?(test?'Voto de teste salvo.':'Voto registrado.'):'Voto retirado.');
   }catch(err){
     if(err.message==='401'){document.querySelector('#account').click();return}
     if(['stale','closed'].includes(err.message)){location.reload();return}
     notify('Falha ao confirmar o voto. Recarregue para conferir.');
   }finally{busy=false;draw()}
 };
 window.addEventListener('hashchange',()=>{dialog.close();draw()});
 draw();
 if(test){
   try{
     const {editor}=await import('./editor.js?v=71');
     editor({applyCrop,data,manage,images,readStream,setStream,update:async next=>{
       data=next;assign();showHosts();await readVotes();draw();
     }});
   }catch(err){console.error(err);notify('Não foi possível abrir o editor. Recarregue a página.')}
 }
})();
