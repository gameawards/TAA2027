(async()=>{
 if(conta.mode!=='previa')return;
 const bar=document.createElement('div');
 bar.className='trial';
 const title=document.createElement('b'),status=document.createElement('span'),exit=document.createElement('a');
 title.textContent='Prévia privada';
 status.role='status';status.textContent='Verificando acesso…';
 exit.href='./#nomeados';exit.textContent='Sair da prévia';
 bar.append(title,status,exit);
 document.querySelector('.site-header').before(bar);
 const count=document.querySelector('.vote-count');
 count.replaceChildren();
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
 let data;
 try{data=await conta.request('previa')}
 catch(err){
   status.textContent=['401','403'].includes(err.message)?'Acesso exclusivo da conta mestra.':'Falha ao carregar a prévia. Recarregue a página.';
   return;
 }
 // Keep withdrawn game names out of the public site source.
 const withdrawn=new Set(['1a022bcca1e463734d1e64beefea7de7ac90e3ac8971b897c7ce21ac3b0c728b']);
 const games=new Map();
 await Promise.all(data.games.map(async game=>{
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(game.id));
   const key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
   if(!withdrawn.has(key))games.set(game.id,game);
 }));
 const slots=data.slots.filter(slot=>games.has(slot.game));
 const byAward=awards2027.map(()=>new Map());
 for(const slot of slots)byAward[slot.category].set(slot.position,games.get(slot.game));
 status.textContent=slots.length+' indicações · Votação fechada';
 [...directory.children].forEach((link,i)=>{
   const badge=document.createElement('small');
   badge.className='draft-total';
   badge.textContent=byAward[i].size+'/5';
   link.append(badge);
 });
 const list=stage.querySelector('.candidate-list');
 // Use the same size for every title and reserve space for the studio.
 function fitTitles(){
   const titles=[...list.querySelectorAll('.nominee-cover:not(.pending) + .nominee-credit strong')];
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
 function draw(){
   if(lastAward<0)return;
   const current=byAward[lastAward];
   count.textContent=current.size+'/5 vagas preenchidas';
   stage.querySelector('p').textContent='Prévia dos nomeados';
   stage.querySelectorAll('.candidate-list li').forEach((card,i)=>{
     const game=current.get(i+1);
     const cover=card.querySelector('.nominee-cover');
     cover.classList.toggle('pending',!game);
     cover.querySelector('img').src=game?.cover||'./interrogacao.webp';
     card.querySelector('strong').textContent=game?.title||'A ser';
     card.querySelector('span').textContent=game?.studio||'anunciado';
   });
   fitTitles();
 }
 window.addEventListener('hashchange',draw);
 draw();
})();
