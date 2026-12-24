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
 const reviews=board.querySelector('[data-reviews]'),feed=board.querySelector('.journal-reviews'),report=board.querySelector('.journal-report');
 const tabs=[categories,notes,reviews,tally],panes=[grid,wall,feed,report];
 let active=0,accepting=true,reportGen=0,feedGen=0;
 function selectTab(next){
   if(next===3&&tally.hidden)next=0;
   active=next;
   tabs.forEach((t,i)=>{t.setAttribute('aria-pressed',String(i===active));panes[i].hidden=i!==active});
   board.querySelector('.journal-dates').hidden=next>1;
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
   if(!all.length)wall.append(el('p',guest?'Entre com o Discord para rever seus jogos.':'Suas indicações vão aparecer aqui, das mais recentes às mais antigas.'),button('Ver categorias',()=>selectTab(0),'journal-secondary'));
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
       row.setAttribute('aria-pressed',String(k===slot));list.append(row);
     });
     body.append(list);
     if(!accepting){
       if(item)body.append(el('p',item.memo||'Sem lembrança escrita.','journal-text'));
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
     const compose=button('Publicar review',()=>reviewForm(null,input.value.trim()),'journal-secondary');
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
         sync(await api(action,{category:i,slot,title,memo:memo.value.trim(),version:lists[i]?.version}));
         paint(-1,action==='remove'?'Indicação removida.':'Indicação salva.');
       }catch(e){
         status.textContent=({closed:'Indicações encerradas. Atualize a página.',duplicate:'Você já indicou esse jogo nesta categoria.',stale:'O quadro mudou em outra aba. Feche e reabra a categoria.',full:'Esta categoria já tem cinco jogos.',invalid:'Confira o título e a lembrança.','401':'Sua sessão expirou. Entre novamente.'})[e.message]||'Não foi possível salvar. Tente novamente.';
         if(['stale','closed'].includes(e.message))d.addEventListener('close',load,{once:true});
       }finally{writing=false;d.inert=false}
     }
   }
   paint(selected);d.showModal();
 }
 function downloadCSV(rows){
   // Keep one source line per nomination, including variants. Avoid spreadsheet formulas.
   const cell=value=>{
     let text=String(value);
     if(/^[\s\uFEFF]*[=+@\-＝＋＠－]/u.test(text))text="'"+text;
     return '"'+text.replaceAll('"','""')+'"';
   };
   const records=[['Categoria','Jogo informado','Participante na categoria'],...rows.map(r=>[
     awards2027[r.category].name,r.game,'C'+(r.category+1)+'-P'+r.participant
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
       content.append(head,el('small',(r.signature||'Anônimo')+' · '+stamp(r)),text);
       if(r.body.length>340){
         text.textContent=r.body.slice(0,340)+'…';
         const more=button('Ler mais',()=>{
           const expanded=more.textContent==='Ler mais';
           more.textContent=expanded?'Mostrar menos':'Ler mais';text.textContent=expanded?r.body:r.body.slice(0,340)+'…';
         });controls.append(more);
       }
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
 async function resizeCover(file){
   if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type)||file.size>20*1024*1024)throw Error('image');
   const img=await createImageBitmap(file);
   try{
     const canvas=el('canvas');
     for(const width of [1080,850,640]){
       const k=Math.min(1,width/Math.max(img.width,img.height));
       canvas.width=Math.max(1,Math.round(img.width*k));canvas.height=Math.max(1,Math.round(img.height*k));
       const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
       const url=canvas.toDataURL('image/webp',.87);
       if(url.startsWith('data:image/webp;base64,')&&url.length<=320000)return url;
     }
   }finally{img.close()}
   throw Error('image');
 }
 function reviewForm(previous=null,game=''){
   const parent=dialog;
   const d=popup(previous?'Editar review':'Publicar review');
   d.addEventListener('close',()=>{if(parent?.open)dialog=parent});
   const status=el('p',null,'journal-status');status.role='status';
   d.append(el('h2',previous?'Editar review':'Publicar review'),el('p','Esta review ficará pública. Sua lembrança privada continua só no seu quadro.'));
   if(!ready){d.append(loginButton(),status);d.showModal();return}
   const form=el('form'),pair=el('div',null,'review-pair');
   function field(label,name,max,value='',parent=form){
     const wrap=el('label',label),input=el(name==='body'?'textarea':'input');
     input.name=name;input.value=value;input.required=name!=='signature';input.maxLength=max;
     wrap.append(input);parent.append(wrap);return input;
   }
   const title=field('Nome do jogo','game',110,previous?.game||game);
   const body=field('O que você achou?','body',5000,previous?.body);longText(body);
   form.append(pair);
   const score=field('Nota de 0 a 10','score',4,previous?.score,pair);
   score.type='number';score.min=0;score.max=10;score.step=.1;score.placeholder='0–10';
   const signature=field('Seu nome (opcional)','signature',60,previous?.signature,pair);
   signature.placeholder='Anônimo';
   const label=el('label','Foto do jogo (opcional)'),file=el('input'),pic=el('img',null,'review-preview');
   file.type='file';file.accept='image/jpeg,image/png,image/webp,image/avif';label.append(file);
   let cover=previous?.cover||null;
   const clear=button('Remover foto',()=>{cover=null;file.value='';display()});
   function display(){clear.hidden=pic.hidden=!cover;if(cover)pic.src=cover;else pic.removeAttribute('src')}
   display();
   const actions=el('div',null,'journal-actions'),post=button(previous?'Salvar review':'Publicar review',null,'journal-primary');post.type='submit';
   file.onchange=async()=>{
     const f=file.files[0];if(!f)return;
     file.disabled=post.disabled=clear.disabled=true;status.textContent='Preparando foto…';
     try{cover=await resizeCover(f);display();status.textContent=''}
     catch{status.textContent='Use uma imagem JPG, PNG, WebP ou AVIF de até 20 MB.';file.value=''}
     finally{file.disabled=post.disabled=clear.disabled=false}
   };
   actions.append(button('Cancelar',()=>d.close(),'journal-secondary'),post);
   form.append(label,pic,clear,status,actions);d.append(form);
   form.onsubmit=async e=>{
     e.preventDefault();if(writing||post.disabled)return;
     if(!title.value.trim()||!body.value.trim()){status.textContent='Preencha o título e a review.';return}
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
