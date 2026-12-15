(async()=>{
 if(conta.mode!=='previa')return;
 const node=(tag,txt,cls)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;if(cls)el.className=cls;return el};
 const status=node('div','','preview-status');
 status.role='status';
 document.body.append(status);
 let timeout;
 function notify(message){
   status.textContent=message;
   clearTimeout(timeout);
   timeout=setTimeout(()=>status.textContent='',3600);
 }
 const count=document.querySelector('.vote-count');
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
 let votes=data.votes;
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
 document.body.append(dialog);
 let pending=null,busy=false;
 cancel.onclick=()=>dialog.close();

 function draw(){
   const valid=votes.filter(v=>[...byAward[v.category].values()].some(g=>g.id===v.game));
   count.textContent='Votos de teste · '+valid.length+'/'+byAward.filter(m=>m.size).length;
   [...directory.children].forEach((tile,i)=>{
     const voted=valid.some(v=>v.category===i);
     tile.classList.toggle('voted',voted);
     const badge=tile.querySelector('small');
     badge.className=voted?'voted-badge':'draft-total';
     badge.textContent=voted?'Votado':byAward[i].size+'/5';
   });
   if(lastAward<0)return;
   const current=byAward[lastAward];
   const choice=valid.find(v=>v.category===lastAward)?.game;
   stage.querySelector('p').textContent=current.size?'Escolha seu voto de teste':'Aguardando nomeados';
   cards.forEach((card,i)=>{
     const game=current.get(i+1);
     const selected=!!game&&game.id===choice;
     const cover=card.querySelector('.nominee-cover');
     cover.classList.toggle('pending',!game);
     const img=cover.querySelector('img'),src=game?.cover||'./interrogacao.webp';
     if(img.getAttribute('src')!==src)img.src=src;
     card.querySelector('strong').textContent=game?.title||'A ser';
     card.querySelector('span').textContent=game?.studio||'anunciado';
     card.classList.toggle('picked',selected);
     card.classList.toggle('unchosen',!!choice&&!selected);
     const btn=card.querySelector('button');
     btn.hidden=!game;
     btn.disabled=busy||!game;
     btn.setAttribute('aria-pressed',String(selected));
     const action=selected?'Retirar voto':choice?'Trocar voto':'Votar';
     btn.setAttribute('aria-label',action+' · '+(game?.title||''));
     btn.textContent=action;
   });
   fitTitles();
 }
 cards.forEach((card,i)=>{
   const btn=node('button','','ballot-button');
   card.append(btn);
   btn.onclick=()=>{
     const game=byAward[lastAward]?.get(i+1);
     if(!game||busy)return;
     const remove=card.classList.contains('picked');
     pending={category:lastAward,game:remove?null:game.id};
     question.textContent=remove?'Retirar voto?':card.classList.contains('unchosen')?'Trocar voto?':'Confirmar voto?';
     heading.replaceChildren(directory.children[lastAward].querySelector('div').cloneNode(true));
     heading.classList.toggle('long-category',Array.from(heading.firstChild.children).some(line=>line.textContent.length>9));
     preview.replaceChildren(card.querySelector('.asset-surface').cloneNode(true));
     dialog.showModal();
   };
 });
 confirm.onclick=async()=>{
   if(!pending||busy)return;
   const vote=pending;
   pending=null;busy=true;dialog.close();draw();
   try{
     votes=await conta.request('previa',vote);
     notify(vote.game?'Voto de teste salvo.':'Voto retirado.');
   }catch(err){
     if(['401','403'].includes(err.message)){location.replace('./#nomeados');return}
     notify('Falha ao confirmar o voto. Recarregue para conferir.');
   }finally{busy=false;draw()}
 };
 window.addEventListener('hashchange',()=>{dialog.close();draw()});
 draw();
})();
