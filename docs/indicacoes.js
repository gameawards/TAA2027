(()=>{
 if(conta.mode==='apuracao')return;
 const board=document.querySelector('.journal'),grid=board.querySelector('.journal-grid'),wall=board.querySelector('.journal-notes');
 const info=board.querySelector('.journal-info'),categories=board.querySelector('[data-view-board]'),notes=board.querySelector('[data-view-notes]'),tally=board.querySelector('[data-tally]');
 const date=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Sao_Paulo'});
 const stamp=g=>date.format(new Date(g.added));
 const api=(action,p={})=>conta.request('nominations',{action,p});
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 function button(text,fn,cls){
   const b=el('button',text,cls);b.type='button';b.onclick=fn;
   if(cls==='journal-primary'||cls==='journal-secondary'){
     b.classList.add('watch-button');
     b.replaceChildren(el('span',text,'nav-label'));
   }
   return b;
 }
 // Keep each star field stable when the board refreshes.
 function sky(seed,count){
   let state=(seed+1)*17137;
   const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
   const x=rand()<.5?18:82,y=rand()<.5?20:80;
   const axis=(center,cluster)=>((cluster?center+32*(rand()-rand()):rand()*100)+100)%100;
   const stars=[];
   for(let n=0;n<count;n++){
     const cluster=rand()<.4;
     stars.push('radial-gradient(circle at '+axis(x,cluster).toFixed(1)+'% '+axis(y,cluster).toFixed(1)+'%,rgb(199 240 255 / '+(.12+rand()*.32).toFixed(2)+') '+(.35+rand()*.68).toFixed(2)+'px,transparent 1.6px)');
   }
   return stars.join(',');
 }
 function decorateCard(card,i){
   card.style.setProperty('--starscape',sky(i,17+i%6));

   const orbits=el('span',null,'journal-orbits');orbits.setAttribute('aria-hidden','true');
   card.append(orbits);
   setupExploreHover(card);
 }
 const glyphs=[
 'M12 4H36V16C36 32 12 32 12 16ZM12 8H5Q5 22 15 22M36 8H43Q43 22 33 22M24 28V38M15 43H33L30 38H18ZM24 9L26 13L30 14L27 17L28 21L24 19L20 21L21 17L18 14L22 13Z',
 'M15 12H33Q40 12 42 24L45 35Q44 42 38 38L30 30H18L10 38Q4 42 3 35L6 21Q8 12 15 12ZM10 21H20M15 16V26M32 18H33M36 23H37',
 'M8 35L32 5L43 16L13 40L4 44ZM26 13L35 22M8 35L13 40M12 38L30 18M12 3V13M7 8H17M35 29V43M28 36H42',
 'M19 34V10L40 5V30M19 17L40 12M19 34A7 5 0 1 1 5 34A7 5 0 1 1 19 34M40 30A7 5 0 1 1 26 30A7 5 0 1 1 40 30',
 'M4 20V28M10 13V35M17 6V42M24 16V32M31 10V38M38 15V33M44 20V28',
 'M17 19A7 7 0 1 0 3 19A7 7 0 1 0 17 19M45 19A7 7 0 1 0 31 19A7 7 0 1 0 45 19M2 38Q10 21 22 38M26 38Q38 21 46 38M24 5V19M18 12H30',
 'M31 14A7 7 0 1 0 17 14A7 7 0 1 0 31 14M12 41V36Q24 16 36 36V41ZM12 14A6 6 0 1 0 12 26M36 14A6 6 0 1 1 36 26M2 40V36Q3 30 11 30M46 40V36Q45 30 37 30',
 'M28 3L7 28H21L17 45L42 17H27Z',
 'M24 3L42 10V24Q39 38 24 45Q9 38 6 24V10ZM24 10L32 22L24 35L16 22ZM24 10V35',
 'M24 13Q16 6 3 9V37Q17 34 24 41Q31 34 45 37V9Q32 6 24 13V41M9 17L18 19M9 24L18 26M30 19L39 17M30 26L39 24',
 'M24 42L5 23V12H10V7H19V12H24V17V12H29V7H38V12H43V23ZM11 18H16V13',
 'M24 3L43 14V35L24 45L5 35V14ZM5 14L24 25L43 14M24 25V45M13 24V25M16 31V32M31 33V34M36 24V25M23 14H25',
 'M16 32C16 25 11 25 11 17A13 13 0 1 1 37 17C37 25 32 25 32 32ZM17 37H31M21 43H27M24 32V20L19 15M24 20L29 15',
 'M24 4L45 15L24 26L3 15ZM3 24L24 35L45 24M3 33L24 44L45 33',
 'M5 6H27V15H42V42H5ZM15 28H32M24 20V36',
 'M34 26L25 42Q23 45 20 43Q17 41 18 37L20 29H9Q4 29 5 24L9 9Q10 5 15 5H30L34 8ZM34 6H43V28H34Z'
 ];
 let lists={},ready=false,guest=false,loading=false,dialog=null,writing=false;
 const entries=i=>lists[i]?.entries||[];
 function heading(i){return directory.children[i].querySelector('div').cloneNode(true)}
 function showWall(on){
   categories.setAttribute('aria-pressed',String(!on));notes.setAttribute('aria-pressed',String(on));
   grid.hidden=on;wall.hidden=!on;
 }
 function render(){
   grid.replaceChildren();wall.replaceChildren();
   const all=[];
   awards2027.forEach(({name},i)=>{
     const games=entries(i);
     const card=button('',()=>openList(i),'journal-card');
     card.setAttribute('aria-label',name+' · '+games.length+' de 5');

     card.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[i]+'"/></svg>';
     const gleam=card.querySelector('path').cloneNode();
     gleam.classList.add('journal-gleam');
     card.querySelector('svg').append(gleam);
     const title=heading(i);title.className='journal-cat';
     const dots=el('span',null,'journal-dots');
     for(let n=0;n<5;n++)dots.append(el('i',null,n<games.length?'filled':''));
     const foot=el('span',null,'journal-foot');
     foot.append(dots,el('small',games.length+' / 5'),el('b',games.length===5?'↗':'+'));
     decorateCard(card,i);card.append(title,foot);grid.append(card);
     games.forEach((g,slot)=>all.push({g,i,slot}));
   });
   all.sort((a,b)=>b.g.added.localeCompare(a.g.added));
   for(const {g,i,slot} of all){
     const card=button('',()=>openList(i,slot),'journal-memory');
     decorateCard(card,i+slot);card.append(el('small',awards2027[i].name),el('strong',g.title));
     if(g.memo)card.append(el('span',g.memo));
     card.append(el('time',stamp(g)));wall.append(card);
   }
   if(!all.length)wall.append(el('p',guest?'Entre com o Discord para rever seus jogos.':'Suas indicações vão aparecer aqui, das mais recentes às mais antigas.'),button('Ver categorias',()=>showWall(false),'journal-secondary'));
   info.replaceChildren();
   if(guest)info.append(loginButton());
   else if(ready)info.textContent=all.length+' '+(all.length===1?'indicação':'indicações')+'  ·  '+awards2027.filter((_,i)=>entries(i).length).length+' de 16 categorias';
 }
 function loginButton(){return button('Entrar com Discord',async()=>{
   try{if(!conta.configured)throw Error();await conta.login()}
   catch{(dialog?.querySelector('[role=status]')||info).textContent='Login indisponível. Atualize a página para tentar novamente.'}
 },'journal-primary')}
 function sync(data){lists=data.lists;guest=false;ready=true;tally.hidden=!data.host;render()}
 async function load(){
   if(board.hidden||loading||writing||dialog)return;
   loading=true;info.textContent='Carregando…';
   try{sync(await api('mine'))}
   catch(e){
     lists={};ready=false;guest=e.message==='401';tally.hidden=true;render();
     if(!guest)info.append(button('Tentar novamente',load,'journal-secondary'));
   }finally{loading=false}
 }
 function popup(title){
   const d=el('dialog',null,'journal-dialog');dialog=d;
   d.setAttribute('aria-label',title);document.body.append(d);
   decoratePanel(d,()=>{if(!writing)d.close()});
   const stars=d.querySelector('.vote-stars');
   stars.querySelectorAll('i').forEach(dot=>dot.remove());
   stars.style.backgroundImage=sky(29,60);
   d.oncancel=e=>{if(writing)e.preventDefault()};
   d.onclose=()=>{d.remove();if(dialog===d)dialog=null};
   return d;
 }
 function openList(i,selected=-1){
   if(dialog||loading)return;
   const d=popup(awards2027[i].name),body=el('div');
   d.append(body);
   function paint(slot=-1,notice=''){
     body.replaceChildren();
     const games=entries(i),item=games[slot];
     const title=el('h2',awards2027[i].name),status=el('p',notice,'journal-status');
     status.role='status';
     body.append(el('small','Indicações  ·  '+games.length+' / 5'),title);
     if(!ready){
       body.append(el('p',guest?'Entre para guardar suas indicações e reencontrá-las em qualquer dispositivo.':'Não foi possível carregar seu quadro.'),guest?loginButton():button('Tentar novamente',()=>{d.close();d.addEventListener('close',load,{once:true})},'journal-secondary'),status);
       return;
     }
     const list=el('div',null,'journal-saved');
     games.forEach((g,k)=>{
       const row=button('',()=>paint(k));
       row.append(el('strong',g.title),el('time',stamp(g)),el('span','Editar'));
       row.setAttribute('aria-pressed',String(k===slot));list.append(row);
     });
     body.append(list);
     if(!item&&games.length===5){body.append(el('p','Você já indicou cinco jogos. Edite ou remova um deles para fazer uma troca.'),status);return}
     const form=el('form'),label=el('label','Nome do jogo'),input=el('input');
     input.maxLength=110;input.required=true;input.placeholder='Digite o título do jogo';input.value=item?.title||'';label.append(input);
     const note=el('label','Lembrança privada (opcional)'),memo=el('textarea');
     memo.maxLength=280;memo.rows=2;memo.placeholder='O que ficou na memória?';memo.value=item?.memo||'';note.append(memo);
     const actions=el('div',null,'journal-actions'),save=button(item?'Salvar alterações':'Indicar jogo',null,'journal-primary');
     save.type='submit';
     if(item)actions.append(button('Remover',()=>{if(confirm('Remover “'+item.title+'” e sua lembrança desta categoria?'))write('remove')},'journal-remove'),button('Voltar',()=>paint(),'journal-secondary'));
     actions.append(save);form.append(label,note,actions);body.append(form,status);
     form.onsubmit=e=>{e.preventDefault();write(item?'edit':'add')};
     async function write(action){
       if(writing)return;
       const title=input.value.trim().replace(/\s+/g,' ');
       if(action!=='remove'&&!title){status.textContent='Digite o nome do jogo.';input.focus();return}
       writing=true;d.inert=true;status.textContent='Salvando…';
       try{
         sync(await api(action,{category:i,slot,title,memo:memo.value.trim(),version:lists[i]?.version}));
         paint(-1,action==='remove'?'Indicação removida.':'Indicação salva.');
       }catch(e){
         status.textContent=({duplicate:'Você já indicou esse jogo nesta categoria.',stale:'O quadro mudou em outra aba. Feche e reabra a categoria.',full:'Esta categoria já tem cinco jogos.',invalid:'Confira o título e a lembrança.','401':'Sua sessão expirou. Entre novamente.'})[e.message]||'Não foi possível salvar. Tente novamente.';
         if(e.message==='stale')d.addEventListener('close',load,{once:true});
       }finally{writing=false;d.inert=false}
     }
   }
   paint(selected);d.showModal();
 }
 tally.onclick=async()=>{
   const d=popup('Apuração de indicações'),line=el('p','Carregando…');
   d.append(el('h2','Indicações da comunidade'),line);d.showModal();
   try{
     const totals=await api('totals');
     line.textContent=totals.length?'Total por jogo, sem nomes ou lembranças pessoais.':'Nenhuma indicação recebida.';
     awards2027.forEach(({name},i)=>{
       const group=totals.filter(t=>t.category===i);
       if(group.length){d.append(el('h3',name));group.forEach(t=>d.append(el('p',t.game+' · '+t.total)))}
     });
   }catch{line.textContent='Não foi possível carregar a apuração.'}
 };
 categories.onclick=()=>showWall(false);notes.onclick=()=>showWall(true);
 setGold(board.querySelector('h1'),'Indicações');
 function mark(){const link=document.querySelector('.navbar [href="#indicacoes"]');if(board.hidden)link.removeAttribute('aria-current');else link.setAttribute('aria-current','page')}
 mark();window.addEventListener('hashchange',()=>{mark();if(board.hidden)dialog?.close();else load()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 if(!board.hidden){render();load()}
})();
