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
 const games=new Map(data.games.map(g=>[g.id,g]));
 const byAward=awards2027.map(()=>new Map());
 for(const slot of data.slots)byAward[slot.category].set(slot.position,games.get(slot.game));
 status.textContent=data.slots.length+' indicações · Votação fechada';
 [...directory.children].forEach((link,i)=>{
   const badge=document.createElement('small');
   badge.className='draft-total';
   badge.textContent=byAward[i].size+'/5';
   link.append(badge);
 });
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
 }
 window.addEventListener('hashchange',draw);
 draw();
})();
