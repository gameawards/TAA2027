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
 'M24 3L43 14V35L24 45L5 35V14ZM5 14L24 25L43 14M24 25V45M10 21V22M14.5 29V30M19 37V38M29 37V38M38 21V22M23 14H25',
 'M16 32C16 25 11 25 11 17A13 13 0 1 1 37 17C37 25 32 25 32 32ZM17 37H31M21 43H27M24 32V20L19 15M24 20L29 15',
 'M24 4L45 15L24 26L3 15ZM3 24L24 35L45 24M3 33L24 44L45 33',
 'M5 6H27V15H42V42H5ZM15 28H32M24 20V36',
 'M34 26L25 42Q23 45 20 43Q17 41 18 37L20 29H9Q4 29 5 24L9 9Q10 5 15 5H30L34 8ZM34 6H43V28H34Z'
 ];
 let lists={},ready=false,guest=false,loading=false,dialog=null,writing=false;
 const entries=i=>lists[i]?.entries||[];
 function heading(i){return directory.children[i].querySelector('div').cloneNode(true)}
 const reviews=board.querySelector('[data-reviews]'),feed=board.querySelector('.journal-reviews'),report=board.querySelector('.journal-report');
 const tabs=[categories,notes,reviews,tally],panes=[grid,wall,feed,report];
 let active=0,accepting=true,reportGen=0,feedGen=0;
 function selectTab(next){
   if(next===3&&tally.hidden)next=0;
   active=next;
   tabs.forEach((t,i)=>{t.setAttribute('aria-pressed',String(i===active));panes[i].hidden=i!==active});
   board.querySelector('.journal-dates').hidden=next!==0;
   board.querySelector('.journal-closed').hidden=accepting||next>1;
   if(next===2)showReviews();
   if(next===3)showReport();
 }
 tabs.forEach((t,i)=>{
   t.replaceChildren(el('span',t.textContent,'nav-label'));
   t.onclick=()=>selectTab(i);
 });
 function longText(field){
   field.maxLength=5000;field.rows=5;
   const limit=el('small',null,'journal-limit');
   const count=()=>limit.textContent=field.value.length+' / 5.000';
   field.oninput=count;count();field.after(limit);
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
     foot.append(dots,el('small',games.length+' / 5'));
     if(games.length===5)foot.append(el('b','↗'));
     decorateCard(card,i);card.append(title,foot);grid.append(card);
     games.forEach((g,slot)=>all.push({g,i,slot}));
   });
   all.sort((a,b)=>b.g.added.localeCompare(a.g.added));
   for(const {g,i,slot} of all){
     const card=button('',()=>openList(i,slot),'journal-memory');
     decorateCard(card,i+slot);backdrop(card,g.catalog);card.append(el('small',awards2027[i].name),el('strong',g.title));
     const foot=el('span',null,'memory-foot');
     foot.append(el('time',stamp(g)),el('span','Ver lembrança','memory-open'));
     card.append(foot);wall.append(card);
   }
   if(!all.length)wall.append(el('p',guest?'Entre com o Discord para rever seus jogos.':'Suas indicações vão aparecer aqui, das mais recentes às mais antigas.'),button('Ver categorias',()=>selectTab(0),'journal-secondary'));
   info.classList.toggle('journal-count',ready&&!guest);
   info.replaceChildren();
   if(guest)info.append(loginButton());
   else if(ready)info.textContent=all.length+' '+(all.length===1?'indicação':'indicações')+'  ·  '+awards2027.filter((_,i)=>entries(i).length).length+' de 16 categorias';
 }
 function loginButton(){return button('Entrar com Discord',async()=>{
   try{if(!conta.configured)throw Error();await conta.login()}
   catch{(dialog?.querySelector('[role=status]')||info).textContent='Login indisponível. Atualize a página para tentar novamente.'}
 },'journal-primary')}
 function sync(data){
   lists=data.lists;guest=false;ready=true;accepting=data.accepting!==false;tally.hidden=!data.host;
   board.querySelector('.journal-closed').hidden=accepting||active>1;
   if(tally.hidden){report.replaceChildren();if(active===3)selectTab(0)}
   render();
 }
 async function load(){
   if(board.hidden||loading||writing||dialog)return;
   loading=true;info.textContent='Carregando…';
   try{sync(await api('mine'))}
   catch(e){
     lists={};ready=false;guest=e.message==='401';tally.hidden=true;reportGen++;report.replaceChildren();if(active===3)selectTab(0);render();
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
 const samples=[
   ['sea','Hollow Knight: Silksong – Sea of Sorrow',null,'Team Cherry'],
   ['1030300','Hollow Knight: Silksong',2025,'Team Cherry'],
   ['367520','Hollow Knight',2017,'Team Cherry'],
   ['553420','TUNIC',2022,'Isometricorp Games'],
   ['1145350','Hades II',2025,'Supergiant Games'],
   ['1145360','Hades',2020,'Supergiant Games']
 ].map(([k,title,year,dev])=>({id:'demo:'+k,title,year,dev}));
 function art(g,large=false){
   if(!g)return '';
   if(g.id==='demo:sea')return './sea-of-sorrow.webp';
   if(samples.some(s=>s.id===g.id))return 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+g.id.slice(5)+'/header.jpg';
   return /^[a-zA-Z0-9_]+$/.test(g.image||'')?'https://images.igdb.com/igdb/image/upload/'+(large?'t_1080p':'t_cover_big_2x')+'/'+g.image+'.jpg':'';
 }
 function backdrop(node,g){
   const src=art(g,!node.classList.contains('journal-memory'));
   node.classList.toggle('sea-demo',g?.id==='demo:sea');
   if(src&&node.classList.contains('journal-memory')&&(g.id==='demo:sea'||g.id.startsWith('igdb:'))){
     const layer=el('span',null,'memory-art');
     layer.setAttribute('aria-hidden','true');node.append(layer);
   }
   if(src){node.classList.add('has-game');node.style.setProperty('--game-art','url("'+src+'")')}
 }
 let searchId=0,demoUntil=0,nextLookup=0;
 const gameCache=new Map();
 function matchGames(games,q){
   const words=q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
   return games.filter(g=>words.length&&words.every(w=>g.title.toLowerCase().includes(w)));
 }
 function gameField(input,initial,change=()=>{}){
   const holder=input.parentNode,box=el('div',null,'game-options'),picked=el('div',null,'game-picked'),hint=el('div',null,'game-hint');
   holder.after(box,hint,picked);
   hint.role='status';box.id='suggestions-'+(++searchId);box.role='listbox';
   input.autocomplete='off';input.setAttribute('role','combobox');input.setAttribute('aria-controls',box.id);input.setAttribute('aria-autocomplete','list');
   let selected=null,timer,sequence=0,index=-1;
   function hide(){
     clearTimeout(timer);sequence++;index=-1;box.hidden=true;box.replaceChildren();hint.textContent='';
     input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
   }
   function choose(g){
     hide();selected=g;picked.hidden=!g;picked.replaceChildren();picked.classList.remove('has-game');
     if(g){
       input.value=g.title;backdrop(picked,g);
       const src=art(g,true);
       if(g.id==='demo:sea')picked.append(el('div',null,'demo-cover'));
       else if(src){const img=el('img');img.alt='';img.src=src;img.onerror=()=>img.remove();picked.append(img)}
       const detail=el('div');
       detail.append(el('small',g.id.startsWith('demo:')?'Catálogo de teste':'IGDB'),el('strong',g.title),el('span',[g.dev,g.year||'Ano a confirmar'].filter(Boolean).join(' · ')));
       const reset=button('×',()=>{input.value='';choose(null);input.focus()});
       reset.setAttribute('aria-label','Limpar jogo');
       picked.append(detail,reset);
     }
     change(g);
   }
   choose(initial||null);
   input.addEventListener('input',()=>{
     if(selected)choose(null);else hide();
     const q=input.value.trim(),seq=sequence;
     if(q.length<3)return;
     const key=q.toLowerCase();
     const cached=gameCache.get(key);
     const current=()=>seq===sequence&&input.isConnected&&input===document.activeElement;
     function show(games,demo=false){
       if(!current())return;
       box.replaceChildren();box.hidden=true;hint.textContent='';
       index=-1;input.removeAttribute('aria-activedescendant');input.setAttribute('aria-expanded','false');
       if(!games?.length){
         hint.textContent=(demo?'Catálogo de teste limitado. ':'')+'Você pode usar o nome digitado.';
         return;
       }
       games.slice(0,5).forEach((g,i)=>{
         const row=button('',()=>choose(g));
         row.tabIndex=-1;row.role='option';row.id=box.id+'-'+i;
         row.append(el('span',g.title),el('time',g.year||'—'));
         row.onmousedown=e=>e.preventDefault();box.append(row);
       });
       box.hidden=false;input.setAttribute('aria-expanded','true');
     }
     if(Date.now()<demoUntil){show(matchGames(samples,q),true);return}
     if(cached&&cached.until>Date.now()){show(cached.games);return}
     // Keep matching results available while a longer query is in flight.
     const recent=[...gameCache.values()].reverse().find(r=>r.until>Date.now()&&key.startsWith(r.key));
     const partial=recent?matchGames(recent.games,q):[];
     if(partial.length)show(partial);
     timer=setTimeout(async()=>{
       if(!current())return;
       nextLookup=Date.now()+285;
       try{
         const result=await conta.request('catalog',q);
         if(result.demo){
           demoUntil=Date.now()+30000;
           show(matchGames(samples,q),true);
         }else{
           if(gameCache.size>=60)gameCache.delete(gameCache.keys().next().value);
           gameCache.set(key,{key,games:result.games,until:Date.now()+300000});
           if(index<0)show(result.games);
         }
       }catch{
         if(current()&&!partial.length)show(matchGames(samples,q),true);
       }
     },Math.max(135,nextLookup-Date.now()));
   });
   input.addEventListener('blur',()=>setTimeout(()=>{if(!box.contains(document.activeElement)&&document.activeElement!==input)hide()},180));
   input.addEventListener('keydown',e=>{
     if(box.hidden)return;
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();return}
     if(e.key==='Enter'&&index>=0){e.preventDefault();box.children[index].click();return}
     if(!['ArrowDown','ArrowUp'].includes(e.key))return;
     e.preventDefault();
     const n=box.children.length;
     index=e.key==='ArrowDown'?(index+1)%n:(index<=0?n-1:index-1);
     [...box.children].forEach((r,i)=>r.setAttribute('aria-selected',i===index?'true':'false'));
     input.setAttribute('aria-activedescendant',box.children[index].id);
     box.children[index].scrollIntoView({block:'nearest'});
   });
   return ()=>selected;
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
       row.append(el('strong',g.title),el('time',stamp(g)),el('span',accepting?'Editar':'Ler'));
       backdrop(row,g.catalog);row.setAttribute('aria-pressed',String(k===slot));list.append(row);
     });
     body.append(list);
     if(!accepting){
       if(item)body.append(el('p',item.memo||'Sem lembrança escrita.','journal-text'),button('Publicar review',()=>reviewForm(null,item.title,item.memo,item.catalog&&{...item.catalog,title:item.title}),'journal-secondary'),status);
       body.append(el('p','Indicações encerradas.'));
       return;
     }
     if(!item&&games.length===5){body.append(el('p','Você já indicou cinco jogos. Edite ou remova um deles para fazer uma troca.'),status);return}
     const form=el('form'),label=el('label','Nome do jogo'),input=el('input');
     input.maxLength=110;input.required=true;input.placeholder='Digite o título do jogo';input.value=item?.title||'';label.append(input);
     const note=el('label','Lembrança privada (opcional)'),memo=el('textarea');
     memo.placeholder='O que ficou na memória?';memo.value=item?.memo||'';note.append(memo);longText(memo);
     const actions=el('div',null,'journal-actions'),save=button(item?'Salvar alterações':'Indicar jogo',null,'journal-primary');
     save.type='submit';
     if(item)actions.append(button('Remover',()=>{if(confirm('Remover “'+item.title+'” e sua lembrança desta categoria?'))write('remove')},'journal-remove'),button('Voltar',()=>paint(),'journal-secondary'));
     actions.append(save);form.append(label,note,actions);body.append(form,status);
     const chosen=gameField(input,item?.catalog&&{...item.catalog,title:item.title});
     const compose=button('Publicar review',()=>reviewForm(null,input.value.trim(),memo.value,chosen()),'journal-secondary');
     const share=el('div',null,'journal-share');
     share.append(el('span','Quer escrever uma opinião pública?'),compose);
     body.append(share);
     form.onsubmit=e=>{e.preventDefault();write(item?'edit':'add')};
     async function write(action){
       if(writing)return;
       const title=input.value.trim().replace(/\s+/g,' ');
       if(action!=='remove'&&!title){status.textContent='Digite o nome do jogo.';input.focus();return}
       writing=true;d.inert=true;status.textContent='Salvando…';
       try{
         sync(await api(action,{category:i,slot,title,catalog:chosen(),memo:memo.value.trim(),version:lists[i]?.version}));
         paint(-1,action==='remove'?'Indicação removida.':'Indicação salva.');
       }catch(e){
         status.textContent=({closed:'Indicações encerradas. Atualize a página.',duplicate:'Você já indicou esse jogo nesta categoria.',stale:'O quadro mudou em outra aba. Feche e reabra a categoria.',full:'Esta categoria já tem cinco jogos.',invalid:'Confira o título e a lembrança.','401':'Sua sessão expirou. Entre novamente.'})[e.message]||'Não foi possível salvar. Tente novamente.';
         if(['stale','closed'].includes(e.message))d.addEventListener('close',load,{once:true});
       }finally{writing=false;d.inert=false}
     }
   }
   const memory=entries(i)[selected];
   if(selected>=0&&memory){
     d.setAttribute('aria-label','Lembrança de '+memory.title);
     const text=el('p',memory.memo||'Você ainda não escreveu uma lembrança para este jogo.','journal-text memory-text');
     const tools=el('div',null,'journal-actions'),status=el('p',null,'journal-status');
     status.role='status';
     body.append(el('small',awards2027[i].name),el('h2',memory.title),el('time',stamp(memory)),text,status,tools);
     if(accepting)tools.append(button(memory.memo?'Editar':'Adicionar lembrança',()=>{
       d.setAttribute('aria-label',awards2027[i].name);paint(selected);
       body.querySelector('textarea')?.focus();
     },'journal-secondary'));
     tools.append(button('Publicar review',()=>reviewForm(null,memory.title,memory.memo,memory.catalog&&{...memory.catalog,title:memory.title}),'journal-primary'));
   }else paint();
   d.showModal();
 }
 function downloadCSV(rows){
   // Keep one source line per nomination, including variants. Avoid spreadsheet formulas.
   const cell=value=>{
     let text=String(value);
     if(/^[\s\uFEFF]*[=+@\-＝＋＠－]/u.test(text))text="'"+text;
     return '"'+text.replaceAll('"','""')+'"';
   };
   const records=[['Categoria','Jogo informado','Participante na categoria','ID do catálogo'],...rows.map(r=>[
     awards2027[r.category].name,r.game,'C'+(r.category+1)+'-P'+r.participant,r.catalog_id||''
   ])];
   const csv=records.map(r=>r.map(cell).join(';')).join('\r\n');
   const a=el('a');
   a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
   a.download='TAA-2027-indicacoes-'+(accepting?'parcial':'final')+'.csv';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 async function showReport(toggle=false){
   if(tally.hidden||active!==3)return;
   const token=++reportGen;
   report.replaceChildren(el('p','Consultando indicações…'));
   try{
     const data=await api(toggle?'collection':'report',toggle?{accepting:!accepting}:{});
     if(token!==reportGen||tally.hidden)return;
     accepting=data.accepting;
     const grouped=new Map();
     for(const r of data.rows){
       const key=r.category+'|'+r.game.toLocaleLowerCase('pt-BR');
       if(!grouped.has(key))grouped.set(key,{...r,total:0});
       grouped.get(key).total++;
     }
     const totals=[...grouped.values()].sort((a,b)=>a.category-b.category||b.total-a.total||a.game.localeCompare(b.game,'pt-BR'));
     const head=el('div',null,'journal-tools'),tools=el('div',null,'journal-actions');
     const toggleBtn=button(accepting?'Encerrar indicações':'Reabrir indicações',()=>{
       if(confirm(accepting?'Encerrar as indicações para todos? As escolhas ficam salvas e não poderão ser alteradas até a reabertura.':'Permitir novas indicações e alterações novamente?'))showReport(true);
     },'journal-secondary');
     const csv=button('Baixar CSV',()=>downloadCSV(data.rows),'journal-primary');
     tools.append(button('Atualizar',()=>showReport(),'journal-secondary'),toggleBtn,csv);
     head.append(el('h2',accepting?'Indicações abertas':'Indicações encerradas'),tools);
     const select=el('select'),search=el('input');
     select.setAttribute('aria-label','Filtrar categoria');select.add(new Option('Todas as categorias',''));
     awards2027.forEach((a,i)=>select.add(new Option(a.name,String(i))));
     search.type='search';search.placeholder='Buscar jogo';search.setAttribute('aria-label','Buscar jogo');
     const filters=el('div',null,'report-filters'),summary=el('strong');
     filters.append(select,search,summary);
     const wrap=el('div',null,'report-scroll'),table=el('table'),header=table.createTHead().insertRow(),body=table.createTBody();
     for(const label of ['Categoria','Jogo informado','Indicações'])header.append(el('th',label));
     wrap.append(table);
     function filter(){
       const rows=totals.filter(r=>(!select.value||r.category===+select.value)&&r.game.toLocaleLowerCase('pt-BR').includes(search.value.trim().toLocaleLowerCase('pt-BR')));
       body.replaceChildren();
       for(const r of rows){
         const tr=body.insertRow();
         tr.append(el('td',awards2027[r.category].name),el('td',r.game),el('td',String(r.total)));
       }
       if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=3;cell.textContent='Nenhuma indicação encontrada.'}
       summary.textContent=rows.reduce((sum,r)=>sum+r.total,0)+' de '+data.rows.length+' indicações';
     }
     select.onchange=search.oninput=filter;filter();
     report.replaceChildren(head,el('p','O CSV inclui todas as categorias, mesmo com filtros ativos. Cada linha traz a grafia informada e um código por pessoa dentro da categoria, sem nomes nem lembranças.'),filters,wrap);
   }catch{
     if(token===reportGen)report.replaceChildren(el('p','Não foi possível conferir os dados.'),button('Recarregar apuração',()=>showReport(),'journal-secondary'));
   }
 }
 // Wheel gestures can stay targeted at the page even after a card moves under the cursor.
 window.addEventListener('wheel',e=>{
   if(active!==2||board.hidden||feed.hidden||e.ctrlKey||!e.deltaY||e.defaultPrevented||!e.cancelable)return;
   const card=document.elementFromPoint(e.clientX,e.clientY)?.closest('.review-card');
   if(!card)return;
   const body=card.querySelector('.review-scroll');
   if(body.scrollHeight<=body.clientHeight+1)return;
   e.preventDefault();
   const unit=e.deltaMode===1?parseFloat(getComputedStyle(body.firstChild).lineHeight):e.deltaMode===2?body.clientHeight:1;
   body.scrollTop+=e.deltaY*unit;
 },{capture:true,passive:false});
 function reviewReader(scroll){
   const reader=el('div',null,'review-reader'),track=el('div',null,'review-track'),thumb=el('i');
   track.append(thumb);reader.append(scroll,track);
   let travel,limit,grab=0;
   function measure(){
     const h=scroll.clientHeight;
     limit=scroll.scrollHeight-h;
     track.hidden=!h||limit<=1;
     if(track.hidden)return;
     const size=Math.max(22,h*h/scroll.scrollHeight);
     travel=h-size;thumb.style.height=size+'px';
     move();
   }
   function move(){if(limit>0)thumb.style.top=travel*scroll.scrollTop/limit+'px'}
   function seek(e){
     if(track.hasPointerCapture(e.pointerId)&&travel>0)
       scroll.scrollTop=(e.clientY-track.getBoundingClientRect().top-grab)*limit/travel;
   }
   track.onpointerdown=e=>{
     grab=e.target===thumb?e.clientY-thumb.getBoundingClientRect().top:thumb.offsetHeight/2;
     track.setPointerCapture(e.pointerId);seek(e);
   };
   track.onpointermove=seek;scroll.onscroll=move;
   const observer=new ResizeObserver(measure);
   observer.observe(reader);for(const child of scroll.children)observer.observe(child);
   return reader;
 }
 async function showReviews(offset=0){
   const gen=++feedGen;
   const tools=el('div',null,'journal-tools'),items=el('div',null,'review-list'),line=el('p','Carregando reviews…');
   tools.append(el('h2','Reviews da comunidade'),button('Publicar review',()=>reviewForm(),'journal-primary'));
   feed.replaceChildren(tools,items,line);
   try{
     const rows=await conta.request('reviews',offset);
     if(gen!==feedGen)return;
     line.textContent=rows.length?'':'A primeira review pode ser a sua. Conte o que achou de um jogo de 2027.';
     line.hidden=!!rows.length;
     for(const r of rows.slice(0,8)){
       const card=el('article',null,'review-card'),content=el('div');
       if(r.cover){const pic=el('img');pic.src=r.cover;pic.alt='';pic.loading='lazy';card.append(pic)}
       const head=el('div',null,'review-heading');
       head.append(el('h3',r.game),el('strong',Number(r.score).toLocaleString('pt-BR')+' / 10'));
       const text=el('p',r.body,'journal-text'),controls=el('div',null,'journal-actions');
       const scroll=el('div',null,'review-scroll');
       scroll.tabIndex=0;scroll.setAttribute('aria-label','Review de '+r.game);
       const byline=el('small',(r.signature||'Anônimo')+' · '+stamp(r));
       byline.title=byline.textContent;head.firstChild.title=r.game;
       scroll.append(text);
       content.append(head,byline,reviewReader(scroll));
       const reactions=el('div',null,'review-reactions');
       const buttons=[1,-1].map(value=>{
         const b=button('',async()=>{
           if(!ready){
             const d=popup('Entrar para reagir');
             d.append(el('h2','Entre para reagir'),loginButton(),el('p',null,'journal-status'));
             d.lastChild.role='status';d.showModal();return;
           }
           buttons.forEach(x=>x.disabled=true);
           try{
             Object.assign(r,await conta.request('react',{target:r.id,value:r.reaction===value?0:value}));
             update();
           }catch{alert('Não foi possível registrar sua reação. Tente novamente.')}
           finally{buttons.forEach(x=>x.disabled=false)}
         });
         b.title=value===1?'Curtir':'Não curtir';
         b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 10H3v11h4zm0 0 5-8c2 0 3 1 2 5l-.5 2H19q3 0 2 4l-2 6q-.5 2-3 2H7Z"/></svg><span></span>';
         reactions.append(b);return b;
       });
       function update(){
         buttons.forEach((b,i)=>{
           const n=(i?r.dislikes:r.likes)||0;
           b.lastChild.textContent=n;b.setAttribute('aria-label',b.title+' · '+n);
           b.setAttribute('aria-pressed',String(r.reaction===(i?-1:1)));
         });
       }
       update();controls.append(reactions);
       if(r.mine)controls.append(button('Editar',()=>reviewForm(r)));
       if(r.mine||!tally.hidden)controls.append(button('Excluir',async()=>{
         if(!confirm('Excluir esta review pública de “'+r.game+'”?'))return;
         try{await api('review_delete',{id:r.id});showReviews()}catch{line.hidden=false;line.textContent='Não foi possível excluir a review.'}
       }));
       if(controls.children.length)content.append(controls);
       card.append(content);items.append(card);
     }
     const pages=el('div',null,'journal-actions');
     if(offset)pages.append(button('Mais recentes',()=>showReviews(offset-8),'journal-secondary'));
     if(rows.length>8)pages.append(button('Mais antigas',()=>showReviews(offset+8),'journal-secondary'));
     feed.append(pages);
   }catch{if(gen===feedGen){line.textContent='Não foi possível carregar as reviews.';feed.append(button('Tentar novamente',()=>showReviews(),'journal-secondary'))}}
 }
 function coverEditor(){
   const box=el('div',null,'review-crop'),canvas=el('canvas',null,'review-preview');
   const label=el('label','Zoom'),zoom=el('input');
   zoom.type='range';zoom.min=1;zoom.max=4;zoom.step=.01;zoom.value=1;
   label.append(zoom);
   canvas.width=1080;canvas.height=720;canvas.tabIndex=0;
   canvas.setAttribute('aria-label','Posicione a foto com o mouse, toque ou setas');
   box.append(el('p','Arraste a foto para ajustar o fundo da review.'),canvas,label);
   box.hidden=true;
   let img,x=0,y=0,drag;
   function clear(){img?.close();img=null;box.hidden=true;drag=null}
   function paint(){
     const k=Math.max(1080/img.width,720/img.height)*Number(zoom.value);
     const w=img.width*k,h=img.height*k;
     x=Math.max(540-w/2,Math.min(w/2-540,x));
     y=Math.max(360-h/2,Math.min(h/2-360,y));
     const ctx=canvas.getContext('2d');
     ctx.clearRect(0,0,1080,720);ctx.imageSmoothingQuality='high';
     ctx.drawImage(img,540-w/2+x,360-h/2+y,w,h);
   }
   zoom.oninput=paint;
   canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e};
   canvas.onlostpointercapture=()=>drag=null;
   canvas.onpointermove=e=>{
     if(!drag||drag.pointerId!==e.pointerId)return;
     const scale=1080/canvas.clientWidth;
     x+=(e.clientX-drag.clientX)*scale;y+=(e.clientY-drag.clientY)*scale;
     drag=e;paint();
   };
   canvas.onkeydown=e=>{
     if(!e.key.startsWith('Arrow'))return;
     e.preventDefault();x+=e.key==='ArrowLeft'?-14:e.key==='ArrowRight'?14:0;
     y+=e.key==='ArrowUp'?-14:e.key==='ArrowDown'?14:0;paint();
   };
   async function load(file,valid=()=>true,automatic=false){
     if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type)||file.size>20*1024*1024)throw Error('image');
     const next=await createImageBitmap(file);
     if(!valid()){next.close();return}
     clear();img=next;zoom.value=1;x=y=0;box.hidden=false;paint();
     if(automatic&&file.type==='image/webp'&&img.width===310&&img.height===388){zoom.value=1.16;paint()}
     if(!automatic)canvas.scrollIntoView({block:'nearest'});
   }
   function encode(){
     for(const q of [.88,.76,.61,.45,.3]){
       const url=canvas.toDataURL('image/webp',q);
       if(url.startsWith('data:image/webp;base64,')&&url.length<=320000)return url;
     }
     throw Error('image');
   }
   return {box,load,encode,clear};
 }
 function reviewForm(previous=null,game='',draft='',source=null){
   const parent=dialog;
   const d=popup(previous?'Editar review':'Publicar review');
   d.addEventListener('close',()=>{if(parent?.open)dialog=parent});
   const status=el('p',null,'journal-status');status.role='status';
   d.append(el('h2',previous?'Editar review':'Publicar review'),el('p',draft?'Copiamos sua lembrança. Revise o texto antes de publicá-lo para todos. O original continua privado.':'Esta review ficará pública após a confirmação.'));
   if(!ready){d.append(loginButton(),status);d.showModal();return}
   const form=el('form'),pair=el('div',null,'review-pair');
   function field(label,name,max,value='',parent=form){
     const wrap=el('label',label),input=el(name==='body'?'textarea':'input');
     input.name=name;input.value=value;input.required=name!=='signature';input.maxLength=max;
     wrap.append(input);parent.append(wrap);return input;
   }
   const title=field('Nome do jogo','game',110,previous?.game||game);
   const body=field('O que você achou?','body',5000,previous?.body??draft);longText(body);
   form.append(pair);
   const score=field('Nota de 0 a 10','score',4,previous?.score,pair);
   score.type='number';score.min=0;score.max=10;score.step=.1;score.placeholder='0–10';
   const signature=field('Seu nome (opcional)','signature',60,previous?.signature,pair);
   signature.placeholder='Anônimo';
   const label=el('label','Foto do jogo (opcional)'),file=el('input'),pic=el('img',null,'review-preview');
   file.type='file';file.accept='image/jpeg,image/png,image/webp,image/avif';label.append(file);
   let cover=previous?.cover||null;
   const crop=coverEditor();
   d.addEventListener('close',crop.clear);
   let auto=false,pictureVersion=0;
   const clear=button('Remover foto',()=>{pictureVersion++;auto=false;crop.clear();cover=null;file.value='';display()});
   function display(){clear.hidden=!cover&&crop.box.hidden;pic.hidden=!cover||!crop.box.hidden;if(cover)pic.src=cover;else pic.removeAttribute('src')}
   display();
   const actions=el('div',null,'journal-actions'),post=button(previous?'Salvar review':'Publicar review',null,'journal-primary');post.type='submit';
   file.onchange=async()=>{
     const f=file.files[0];if(!f)return;
     pictureVersion++;auto=false;file.disabled=post.disabled=clear.disabled=true;status.textContent='Preparando foto…';
     try{await crop.load(f);if(!d.open){crop.clear();return}display();status.textContent=''}
     catch{status.textContent='Use uma imagem JPG, PNG, WebP ou AVIF de até 20 MB.';file.value=''}
     finally{file.disabled=post.disabled=clear.disabled=false}
   };
   actions.append(button('Cancelar',()=>d.close(),'journal-secondary'),post);
   form.append(label,pic,crop.box,clear,status,actions);d.append(form);
   gameField(title,source,async g=>{
     const version=++pictureVersion;
     if(auto){crop.clear();auto=false;display()}
     if(!art(g)||cover||file.value)return;
     const valid=()=>version===pictureVersion&&d.open&&!writing;
     try{
       const res=await fetch(art(g,true),{signal:AbortSignal.timeout(5000)});
       if(!res.ok)throw Error();
       await crop.load(await res.blob(),valid,true);
       if(valid()){auto=true;display()}
     }catch{if(valid())status.textContent='Capa indisponível. Você pode enviar outra foto.'}
   });
   form.onsubmit=async e=>{
     e.preventDefault();if(writing||post.disabled)return;
     if(!title.value.trim()||!body.value.trim()){status.textContent='Preencha o título e a review.';return}
     if(!crop.box.hidden){
       try{cover=crop.encode()}catch{status.textContent='Não foi possível preparar a foto. Escolha outra imagem.';return}
     }
     if(!confirm('Publicar sua opinião, nota e os dados preenchidos para todos os visitantes?'))return;
     writing=true;d.inert=true;status.textContent='Salvando…';
     try{
       await api('review_save',{id:previous?.id,game:title.value.trim(),body:body.value.trim(),score:score.valueAsNumber,signature:signature.value.trim(),cover});
       d.close();
       if(parent?.open){parent.querySelector('[role=status]').textContent='Review publicada. Sua indicação é salva separadamente.'}
       else selectTab(2);
     }catch{status.textContent='Não foi possível publicar. Confira os dados e tente novamente.'}
     finally{writing=false;d.inert=false}
   };
   d.showModal();
 }
 setGold(board.querySelector('h1'),'Indicações');
 function mark(){const link=document.querySelector('.navbar [href="#indicacoes"]');if(board.hidden)link.removeAttribute('aria-current');else link.setAttribute('aria-current','page')}
 mark();window.addEventListener('hashchange',()=>{mark();if(board.hidden){dialog?.close();reportGen++;report.replaceChildren()}else{selectTab(active);load()}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
 if(!board.hidden){render();load()}
})();
